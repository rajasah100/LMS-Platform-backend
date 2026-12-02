const jwt = require("jsonwebtoken");
const asyncHandler = require("express-async-handler");
const { findById } = require("../utils/model");

const protect = asyncHandler(async (req, res, next) => {
  let token;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith("Bearer")) {
    try {
      token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.type === "mentor") {
        res.status(401);
        throw new Error("Not authorized, admin token required");
      }
      req.admin = await findById("Admin", decoded.id);
      if (!req.admin) {
        res.status(401);
        throw new Error("Not authorized, admin not found");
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

module.exports = { protect };
