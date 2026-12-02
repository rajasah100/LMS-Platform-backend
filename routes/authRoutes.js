const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

const generateToken = (id) =>
  jwt.sign({ id, type: "admin" }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });

const normalizeEmail = (email) => String(email || "").toLowerCase().trim();

const requireSuperAdmin = (req, res, next) => {
  if (req.admin?.role !== "super-admin") {
    res.status(403);
    throw new Error("Only a super-admin can perform this action");
  }
  next();
};

// @route  POST /api/auth/register  (use once to create the first admin, then remove/protect it)
router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password, setupKey } = req.body;

    if (setupKey !== process.env.JWT_SECRET) {
      res.status(403);
      throw new Error("Invalid setup key");
    }

    const exists = await prisma.admin.findUnique({ where: { email: normalizeEmail(email) } });
    if (exists) {
      res.status(400);
      throw new Error("Admin already exists");
    }

    const admin = await prisma.admin.create({
      data: input("Admin", { name, email, password, role: "super-admin" }),
    });
    res.status(201).json({
      _id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      token: generateToken(admin.id),
    });
  })
);

// @route  POST /api/auth/login
router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const admin = await prisma.admin.findUnique({ where: { email: normalizeEmail(email) } });

    if (admin && (await bcrypt.compare(String(password || ""), admin.password))) {
      res.json({
        _id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        token: generateToken(admin.id),
      });
    } else {
      res.status(401);
      throw new Error("Invalid email or password");
    }
  })
);

// @route  GET /api/auth/me
router.get(
  "/me",
  protect,
  asyncHandler(async (req, res) => {
    res.json(toJSON("Admin", req.admin));
  })
);

// @route  GET /api/auth/admins (super-admin only)
router.get(
  "/admins",
  protect,
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const admins = await prisma.admin.findMany({ orderBy: { createdAt: "asc" } });
    res.json(toJSON("Admin", admins));
  })
);

// @route  POST /api/auth/admins (super-admin only) - invite a new editor/admin
router.post(
  "/admins",
  protect,
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const { name, email, password, role } = req.body;
    const exists = await prisma.admin.findUnique({ where: { email: normalizeEmail(email) } });
    if (exists) {
      res.status(400);
      throw new Error("Admin already exists");
    }
    const admin = await prisma.admin.create({
      data: input("Admin", { name, email, password, role: role === "super-admin" ? "super-admin" : "editor" }),
    });
    res.status(201).json({ _id: admin.id, name: admin.name, email: admin.email, role: admin.role });
  })
);

// @route  DELETE /api/auth/admins/:id (super-admin only)
router.delete(
  "/admins/:id",
  protect,
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.admin.id) {
      res.status(400);
      throw new Error("You cannot remove your own account");
    }
    await deleteById("Admin", req.params.id);
    res.json({ message: "Admin removed" });
  })
);

module.exports = router;
