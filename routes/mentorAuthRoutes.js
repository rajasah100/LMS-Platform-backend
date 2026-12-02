const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { toJSON } = require("../utils/model");
const { protectMentor } = require("../middleware/mentorAuth");

const router = express.Router();

const generateToken = (id) =>
  jwt.sign({ id, type: "mentor" }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || "").toLowerCase().trim();
    const password = String(req.body.password || "");
    const matches = await prisma.$queryRaw`
      SELECT "mentor_id", "password"
      FROM "mentor_dashboard_credentials"
      WHERE "login_email" = ${email}
      LIMIT 2
    `;

    if (matches.length !== 1 || !(await bcrypt.compare(password, matches[0].password))) {
      res.status(401);
      throw new Error("Invalid email or password");
    }

    const mentor = await prisma.mentor.findUnique({ where: { id: matches[0].mentor_id } });
    if (!mentor || !mentor.published) {
      res.status(401);
      throw new Error("Invalid email or password");
    }
    res.json({
      ...toJSON("Mentor", mentor),
      token: generateToken(mentor.id),
    });
  })
);

router.get(
  "/me",
  protectMentor,
  asyncHandler(async (req, res) => {
    res.json(toJSON("Mentor", req.mentor));
  })
);

module.exports = router;
