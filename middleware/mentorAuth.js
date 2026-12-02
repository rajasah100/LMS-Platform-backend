const jwt = require("jsonwebtoken");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { findById } = require("../utils/model");

const protectMentor = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer")) {
    res.status(401);
    throw new Error("Not authorized, no token");
  }

  let decoded;
  try {
    decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
  } catch (err) {
    res.status(401);
    throw new Error("Not authorized, token invalid");
  }

  if (decoded.type !== "mentor") {
    res.status(401);
    throw new Error("Not authorized, mentor token required");
  }
  req.mentor = await findById("Mentor", decoded.id);
  const credentials = req.mentor
    ? await prisma.$queryRaw`SELECT "mentor_id" FROM "mentor_dashboard_credentials" WHERE "mentor_id" = ${req.mentor.id}::uuid`
    : [];
  if (!req.mentor || !credentials.length) {
    res.status(401);
    throw new Error("Not authorized, mentor account unavailable");
  }

  next();
});

module.exports = { protectMentor };
