// Run: npm run seed
//
// Restores the site's content from prisma/seed-data.json — a snapshot of
// everything managed from the admin panel (courses, mentors, alumni,
// projects, FAQs, banners, settings, library…). Refresh the snapshot from
// the current database with: npm run seed:export
//
// Each row is upserted by its id: existing rows are updated, missing ones
// created, and nothing is deleted. So it is safe to run on a database that
// already has students, enrollments and payments — they are never touched.
//
// `npm run seed -- --prune` also deletes content rows that are NOT in the
// snapshot (e.g. old test entries). Courses are never pruned, because
// deleting a course would also delete students' enrollments in it.
const dotenv = require("dotenv");

dotenv.config();

const connectDB = require("./config/db");
const prisma = require("./config/prisma");
const data = require("./prisma/seed-data.json");

// Same order as the export: LiveClass rows reference Course rows.
const TABLES = [
  "SiteSettings",
  "SiteStats",
  "Course",
  "Mentor",
  "Alumni",
  "Project",
  "Testimonial",
  "Faq",
  "Post",
  "JobPosting",
  "Coupon",
  "HeroBanner",
  "Partner",
  "Ad",
  "Skill",
  "TrainingStep",
  "Resource",
  "LiveClass",
];

const NEVER_PRUNE = ["Course"];
const prune = process.argv.includes("--prune");

const delegate = (model) => prisma[model[0].toLowerCase() + model.slice(1)];

const run = async () => {
  await connectDB();
  const ops = [];
  if (prune) {
    for (const model of TABLES) {
      if (NEVER_PRUNE.includes(model)) continue;
      const keep = (data[model] || []).map((r) => r.id);
      ops.push(delegate(model).deleteMany({ where: { id: { notIn: keep } } }));
    }
  }
  for (const model of TABLES) {
    for (const row of data[model] || []) {
      const { id, ...fields } = row;
      ops.push(delegate(model).upsert({ where: { id }, create: row, update: fields }));
    }
  }
  const results = await prisma.$transaction(ops);
  if (prune) {
    const removed = results.filter((r) => r && typeof r.count === "number").reduce((n, r) => n + r.count, 0);
    console.log(`Pruned ${removed} row(s) not in the snapshot`);
  }

  for (const model of TABLES) {
    if (data[model]?.length) console.log(`${model.padEnd(14)} ${data[model].length}`);
  }
  console.log("Seed data restored");
  await prisma.$disconnect();
  process.exit();
};

run();
