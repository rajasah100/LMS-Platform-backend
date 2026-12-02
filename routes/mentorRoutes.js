const express = require("express");
const bcrypt = require("bcryptjs");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { ValidationError, input, toJSON, findById, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

const ensureUniqueLoginEmail = async (email, excludeId) => {
  const existing = excludeId
    ? await prisma.$queryRaw`
        SELECT "mentor_id" FROM "mentor_dashboard_credentials"
        WHERE "login_email" = ${email} AND "mentor_id" <> ${excludeId}::uuid LIMIT 1
      `
    : await prisma.$queryRaw`
        SELECT "mentor_id" FROM "mentor_dashboard_credentials"
        WHERE "login_email" = ${email} LIMIT 1
      `;
  if (existing.length) {
    throw new ValidationError(["Another mentor account already uses this email"]);
  }
};

const saveCredentials = (tx, mentorId, email, password) =>
  tx.$executeRaw`
    INSERT INTO "mentor_dashboard_credentials" ("mentor_id", "login_email", "password", "updated_at")
    VALUES (${mentorId}::uuid, ${email}, ${password}, CURRENT_TIMESTAMP)
    ON CONFLICT ("mentor_id") DO UPDATE
    SET "login_email" = EXCLUDED."login_email",
        "password" = EXCLUDED."password",
        "updated_at" = CURRENT_TIMESTAMP
  `;

// @route GET /api/mentors (public)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const mentors = await prisma.mentor.findMany({
      where: { published: true },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    });
    res.json(toJSON("Mentor", mentors));
  })
);

// @route GET /api/mentors/:id (public)
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const mentor = await findById("Mentor", req.params.id);
    if (!mentor || !mentor.published) {
      res.status(404);
      throw new Error("Mentor not found");
    }
    res.json(toJSON("Mentor", mentor));
  })
);

// @route POST /api/mentors (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const { password, ...profile } = req.body;
    const data = input("Mentor", profile);
    let hashedPassword;
    if (password) {
      if (String(password).length < 8) {
        res.status(400);
        throw new Error("Mentor password must be at least 8 characters");
      }
      if (!data.email) {
        res.status(400);
        throw new Error("An email address is required to create a mentor login");
      }
      await ensureUniqueLoginEmail(data.email);
      hashedPassword = await bcrypt.hash(String(password), 12);
    }
    const mentor = hashedPassword
      ? await prisma.$transaction(async (tx) => {
          const created = await tx.mentor.create({ data });
          await saveCredentials(tx, created.id, data.email, hashedPassword);
          return created;
        })
      : await prisma.mentor.create({ data });
    res.status(201).json(toJSON("Mentor", mentor));
  })
);

// @route PUT /api/mentors/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const current = await findById("Mentor", req.params.id);
    if (!current) {
      res.status(404);
      throw new Error("Mentor not found");
    }
    const { password, ...profile } = req.body;
    const data = input("Mentor", profile, { partial: true });
    if (password) {
      if (String(password).length < 8) {
        res.status(400);
        throw new Error("Mentor password must be at least 8 characters");
      }
    }
    const email = String(data.email ?? current.email ?? "").toLowerCase().trim();
    const credentialRows = await prisma.$queryRaw`
      SELECT "mentor_id" FROM "mentor_dashboard_credentials"
      WHERE "mentor_id" = ${current.id}::uuid
      LIMIT 1
    `;
    const hasCredentials = credentialRows.length > 0;
    if ((password || hasCredentials) && !email) {
      res.status(400);
      throw new Error("An email address is required to create a mentor login");
    }
    if (email && (password || hasCredentials) && (data.email !== undefined || password)) {
      await ensureUniqueLoginEmail(email, current.id);
    }
    const hashedPassword = password ? await bcrypt.hash(String(password), 12) : null;
    const mentor = password || hasCredentials
      ? await prisma.$transaction(async (tx) => {
          const updated = await tx.mentor.update({ where: { id: current.id }, data });
          if (hashedPassword) {
            await saveCredentials(tx, updated.id, email, hashedPassword);
          } else if (data.email !== undefined) {
            await tx.$executeRaw`
              UPDATE "mentor_dashboard_credentials"
              SET "login_email" = ${email}, "updated_at" = CURRENT_TIMESTAMP
              WHERE "mentor_id" = ${updated.id}::uuid
            `;
          }
          return updated;
        })
      : await updateById("Mentor", req.params.id, data);
    if (!mentor) {
      res.status(404);
      throw new Error("Mentor not found");
    }
    res.json(toJSON("Mentor", mentor));
  })
);

// @route DELETE /api/mentors/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const mentor = await deleteById("Mentor", req.params.id);
    if (!mentor) {
      res.status(404);
      throw new Error("Mentor not found");
    }
    res.json({ message: "Mentor removed" });
  })
);

module.exports = router;
