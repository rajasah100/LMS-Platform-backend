// One-time utility to promote an existing admin account to super-admin.
// Useful when an admin was created before role-based access was added, or
// when you need to grant super-admin without going through the register
// setup-key flow again.
//
// Run: node promoteAdmin.js someone@example.com
const dotenv = require("dotenv");

dotenv.config();

const connectDB = require("./config/db");
const prisma = require("./config/prisma");

const email = process.argv[2];

if (!email) {
  console.error("Usage: node promoteAdmin.js <admin-email>");
  process.exit(1);
}

const run = async () => {
  await connectDB();
  const admin = await prisma.admin.findUnique({ where: { email: email.toLowerCase().trim() } });

  if (!admin) {
    console.error(`No admin found with email: ${email}`);
    process.exit(1);
  }

  await prisma.admin.update({ where: { id: admin.id }, data: { role: "super-admin" } });

  console.log(`✓ ${admin.email} is now a super-admin.`);
  process.exit(0);
};

run();
