const { Prisma } = require("@prisma/client");
const prisma = require("../config/prisma");

// Helpers that sit between Express and Prisma so the API keeps the JSON
// shape the frontend relies on from the MongoDB days:
//   - the primary key is exposed as `_id`
//   - a foreign key (`courseId`) is returned as `course`: the id when the
//     relation isn't loaded, or the related row when it's included — just
//     like a Mongoose populate(). Request bodies can send { course: "<id>" }.
// They also validate/normalize request bodies, since Prisma itself only
// checks types.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isValidId = (id) => UUID_RE.test(String(id ?? ""));

// Never returned by the API.
const HIDDEN_FIELDS = ["password"];

class ValidationError extends Error {
  constructor(messages) {
    super(messages.join(", "));
    this.name = "ValidationError";
  }
}

// Mirrors the old sub-document validation for course modules.
const validateModules = (modules) => {
  if (!Array.isArray(modules)) return "modules must be an array";
  for (const [i, m] of modules.entries()) {
    if (!m?.title) return `Module ${i + 1}: title is required`;
    if (!m?.videoUrl) return `Module ${i + 1}: videoUrl is required`;
  }
};

// Per-field rules Prisma's schema can't express.
const normalizedEmail = { lowercase: true, trim: true };
const RULES = {
  Admin: { email: normalizedEmail, role: { enum: ["super-admin", "editor"] } },
  Contact: { status: { enum: ["new", "contacted", "closed"] } },
  Coupon: { code: { uppercase: true, trim: true }, discountType: { enum: ["percent", "flat"] } },
  Course: {
    title: { trim: true },
    slug: { lowercase: true },
    category: {
      enum: ["DSA", "Machine Learning", "Generative AI", "Data Science", "Cybersecurity", "Full Stack", "Other"],
    },
    level: { enum: ["Beginner", "Intermediate", "Advanced"] },
    status: { enum: ["Upcoming", "Ongoing", "Completed"] },
    modules: { validate: validateModules },
  },
  Enrollment: { status: { enum: ["pending", "confirmed", "cancelled"] } },
  JobPosting: { type: { enum: ["Full-time", "Part-time", "Internship", "Contract"] } },
  LiveClass: { platform: { enum: ["Zoom", "Google Meet", "YouTube Live", "Other"] } },
  Mentor: { email: normalizedEmail },
  NewsletterSubscriber: { email: normalizedEmail },
  Payment: { status: { enum: ["pending", "completed", "failed"] } },
  Project: {
    category: {
      enum: ["Web Development", "Machine Learning", "Generative AI", "Data Science", "Cybersecurity", "Other"],
    },
  },
  Resource: {
    title: { trim: true },
    category: {
      enum: ["DSA", "Machine Learning", "Generative AI", "Data Science", "Cybersecurity", "Full Stack", "Other"],
    },
    author: { trim: true },
    type: { enum: ["Book", "Notes", "Cheat Sheet", "Link", "Video"] },
  },
  Review: { rating: { min: 1, max: 5 } },
  Student: { email: normalizedEmail },
  Testimonial: { rating: { min: 1, max: 5 } },
  TrainingStep: {
    icon: { enum: ["route", "code", "users", "calendar", "rocket", "certificate", "chart", "chat"] },
  },
};

// ---- schema metadata ------------------------------------------------------

const MODELS = {};
for (const model of Prisma.dmmf.datamodel.models) {
  const fields = Object.fromEntries(model.fields.map((f) => [f.name, f]));
  // foreign-key scalar -> relation name, e.g. courseId -> course
  const relationOf = {};
  for (const f of model.fields) {
    if (f.kind === "object" && f.relationFromFields?.length === 1) relationOf[f.relationFromFields[0]] = f.name;
  }
  MODELS[model.name] = { fields, relationOf, rules: RULES[model.name] || {} };
}

const getModel = (name) => {
  const model = MODELS[name];
  if (!model) throw new Error(`Unknown model: ${name}`);
  return model;
};

// prisma.heroBanner for "HeroBanner"
const delegate = (name) => prisma[name[0].toLowerCase() + name.slice(1)];

// ---- input ----------------------------------------------------------------

const isBlank = (v) => v === "" || v === undefined || v === null;

const castValue = (field, label, value, rule, errors) => {
  if (field.isList) {
    const list = value == null ? [] : Array.isArray(value) ? value : [value];
    return field.type === "Int" ? list.map(Number) : list.map(String);
  }

  switch (field.type) {
    case "String": {
      // A foreign key sent as a populated object, e.g. { _id, title }.
      if (field.nativeType?.[0] === "Uuid") {
        const id = value && typeof value === "object" ? value._id ?? value.id : value;
        if (isBlank(id)) return null;
        if (!isValidId(id)) errors.push(`${label} is invalid`);
        return String(id);
      }
      if (value === null) return null;
      let v = String(value);
      if (rule.trim) v = v.trim();
      if (rule.lowercase) v = v.toLowerCase();
      if (rule.uppercase) v = v.toUpperCase();
      if (rule.enum && !rule.enum.includes(v)) errors.push(`${label} must be one of: ${rule.enum.join(", ")}`);
      return v;
    }
    case "Int":
    case "Float": {
      // Blank strings from HTML forms mean "no value".
      if (isBlank(value)) return null;
      const n = Number(value);
      if (Number.isNaN(n) || (field.type === "Int" && !Number.isInteger(n))) {
        errors.push(`${label} must be ${field.type === "Int" ? "a whole number" : "a number"}`);
        return value;
      }
      if (rule.min !== undefined && n < rule.min) errors.push(`${label} must be at least ${rule.min}`);
      if (rule.max !== undefined && n > rule.max) errors.push(`${label} must be at most ${rule.max}`);
      return n;
    }
    case "Boolean":
      if (isBlank(value)) return null;
      return value === true || value === "true";
    case "DateTime": {
      if (isBlank(value)) return null;
      const d = new Date(value);
      if (Number.isNaN(d.getTime())) errors.push(`${label} must be a valid date`);
      return d;
    }
    case "Json": {
      const v = value ?? (field.hasDefaultValue ? JSON.parse(field.default) : null);
      const message = rule.validate?.(v);
      if (message) errors.push(message);
      return v;
    }
    default:
      return value;
  }
};

// Builds a Prisma `data` object from a request body: keeps only real
// columns (never the id or timestamps), casts form values, applies the
// RULES above and reports missing required fields. With `partial`, missing
// fields are left untouched (for updates).
const input = (modelName, body = {}, { partial = false } = {}) => {
  const { fields, relationOf, rules } = getModel(modelName);
  const data = {};
  const errors = [];

  for (const field of Object.values(fields)) {
    if (field.kind === "object" || field.isId || field.isUpdatedAt || field.name === "createdAt") continue;

    const relation = relationOf[field.name];
    const label = relation || field.name;
    const raw = body[field.name] !== undefined ? body[field.name] : relation ? body[relation] : undefined;
    const required = field.isRequired && !field.hasDefaultValue && !field.isList;

    if (raw === undefined) {
      if (required && !partial) errors.push(`${label} is required`);
      continue;
    }

    const value = castValue(field, label, raw, rules[field.name] || {}, errors);
    // A blank form field on create means "use the column default".
    if (value === null && field.hasDefaultValue && !partial) continue;
    if (field.isRequired && (value === null || value === "")) {
      errors.push(`${label} is required`);
      continue;
    }
    data[field.name] = value;
  }

  if (errors.length) throw new ValidationError(errors);
  return data;
};

// ---- output ---------------------------------------------------------------

// Converts a row (or array of rows) returned by Prisma into API JSON.
const toJSON = (modelName, row) => {
  if (Array.isArray(row)) return row.map((r) => toJSON(modelName, r));
  if (row == null) return row;

  const { fields, relationOf } = getModel(modelName);
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    if (HIDDEN_FIELDS.includes(key)) continue;
    const field = fields[key];
    if (key === "id") out._id = value;
    else if (relationOf[key]) {
      // Only the id when the relation itself wasn't loaded.
      if (!(relationOf[key] in row)) out[relationOf[key]] = value;
    } else if (field?.kind === "object") out[key] = toJSON(field.type, value);
    else out[key] = value;
  }
  return out;
};

// ---- lookups by id ----------------------------------------------------------

const isNotFound = (err) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025";

// These return null (like Mongoose) for missing rows and for ids that aren't
// valid UUIDs, e.g. an old MongoDB ObjectId or a typo in a URL.
const findById = (modelName, id, args = {}) =>
  isValidId(id) ? delegate(modelName).findUnique({ ...args, where: { id } }) : Promise.resolve(null);

const updateById = async (modelName, id, body) => {
  if (!isValidId(id)) return null;
  try {
    return await delegate(modelName).update({ where: { id }, data: input(modelName, body, { partial: true }) });
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
};

const deleteById = async (modelName, id) => {
  if (!isValidId(id)) return null;
  try {
    return await delegate(modelName).delete({ where: { id } });
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
};

module.exports = { isValidId, ValidationError, input, toJSON, findById, updateById, deleteById };
