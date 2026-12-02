const prisma = require("./prisma");

// Tables are created/changed by Prisma migrations (npm run db:migrate in
// development, npm run db:deploy in production), not at startup.
const connectDB = async () => {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    const { hostname, pathname } = new URL(process.env.DATABASE_URL);
    console.log(`PostgreSQL connected: ${hostname}${pathname}`);
  } catch (err) {
    console.error(`PostgreSQL connection error: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
