// Snapshots the site's current content (everything managed from the admin
// panel) into prisma/seed-data.json, so `npm run seed` can recreate it.
//
// Read-only: it never changes the database. User data — admins, students,
// enrollments, payments, reviews, inquiries, newsletter subscribers — is
// deliberately left out.
//
// Run with: npm run seed:export
const fs = require("fs");
const path = require("path");
const connectDB = require("./config/db");
const prisma = require("./config/prisma");

// Order matters for seeding: LiveClass rows reference Course rows.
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

const OUT = path.join(__dirname, "prisma", "seed-data.json");

const delegate = (model) => prisma[model[0].toLowerCase() + model.slice(1)];

const run = async () => {
  await connectDB();
  const data = {};
  for (const model of TABLES) {
    const rows = await delegate(model).findMany();
    // updatedAt is set automatically on write, so it isn't stored.
    data[model] = rows.map(({ updatedAt, ...row }) => row);
    console.log(`${model.padEnd(14)} ${rows.length}`);
  }
  fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
  console.log(`Saved to ${path.relative(process.cwd(), OUT)}`);
  await prisma.$disconnect();
  process.exit();
};

run();
