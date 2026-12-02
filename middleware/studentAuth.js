const jwt = require("jsonwebtoken");
const asyncHandler = require("express-async-handler");
const { findById } = require("../utils/model");

const protectStudent = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer")) {
    try {
      const token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.student = await findById("Student", decoded.id, { include: { enrolledCourses: true } });
      if (!req.student) {
        res.status(401);
        throw new Error("Not authorized, student not found");
      }
      return next();
    } catch (err) {
      res.status(401);
      throw new Error("Not authorized, token invalid");
    }
  }
  res.status(401);
  throw new Error("Not authorized, no token");
});

module.exports = { protectStudent };
