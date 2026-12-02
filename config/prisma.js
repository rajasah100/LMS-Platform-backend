const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");
require("dotenv").config();

// Hashes a plain-text password before it's written, for every create/update
// on the tables that store one.
const hashPassword = async (data) => {
  if (data && typeof data.password === "string") {
    const salt = await bcrypt.genSalt(10);
    data.password = await bcrypt.hash(data.password, salt);
  }
};

const passwordHooks = {
  async create({ args, query }) {
    await hashPassword(args.data);
    return query(args);
  },
  async update({ args, query }) {
    await hashPassword(args.data);
    return query(args);
  },
};

// Single shared client. DATABASE_URL example:
//   postgres://postgres:password@localhost:5432/achieverpath
// Add ?sslmode=require for hosted Postgres (Neon, Supabase, Render, etc.).
const prisma = new PrismaClient({
  // Query errors are thrown to the route and reported by the error handler,
  // so they aren't logged here too.
  log: process.env.DB_LOGGING === "true" ? ["query", "warn", "error"] : ["warn"],
}).$extends({
  query: { admin: passwordHooks, student: passwordHooks },
});

module.exports = prisma;
