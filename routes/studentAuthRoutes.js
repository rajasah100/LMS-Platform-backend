const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, findById } = require("../utils/model");
const { protectStudent } = require("../middleware/studentAuth");

const router = express.Router();

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "30d" });

const makeReferralCode = (name) =>
  `${String(name || "").split(" ")[0].toUpperCase().slice(0, 5)}${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

const normalizeEmail = (email) => String(email || "").toLowerCase().trim();

// @route POST /api/students/register
router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password, phone, referredBy } = req.body;
    const exists = await prisma.student.findUnique({ where: { email: normalizeEmail(email) } });
    if (exists) {
      res.status(400);
      throw new Error("An account with this email already exists");
    }
    const student = await prisma.student.create({
      data: input("Student", {
        name, email, password, phone,
        referralCode: makeReferralCode(name),
        referredBy,
      }),
    });
    res.status(201).json({
      _id: student.id,
      name: student.name,
      email: student.email,
      referralCode: student.referralCode,
      token: generateToken(student.id),
    });
  })
);

// @route POST /api/students/login
router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const student = await prisma.student.findUnique({ where: { email: normalizeEmail(email) } });
    if (student && (await bcrypt.compare(String(password || ""), student.password))) {
      res.json({
        _id: student.id,
        name: student.name,
        email: student.email,
        referralCode: student.referralCode,
        token: generateToken(student.id),
      });
    } else {
      res.status(401);
      throw new Error("Invalid email or password");
    }
  })
);

// @route GET /api/students/me
router.get(
  "/me",
  protectStudent,
  asyncHandler(async (req, res) => {
    const student = await prisma.student.findUnique({
      where: { id: req.student.id },
      include: {
        enrolledCourses: { include: { course: true }, orderBy: { enrolledAt: "asc" } },
        wishlist: { include: { course: true }, orderBy: { createdAt: "asc" } },
      },
    });
    // The wishlist is returned as the courses themselves, not the join rows.
    res.json({
      ...toJSON("Student", student),
      wishlist: student.wishlist.map((w) => toJSON("Course", w.course)),
    });
  })
);

// @route POST /api/students/wishlist/:courseId (toggle)
router.post(
  "/wishlist/:courseId",
  protectStudent,
  asyncHandler(async (req, res) => {
    const course = await findById("Course", req.params.courseId);
    if (!course) {
      res.status(404);
      throw new Error("Course not found");
    }
    const key = { studentId_courseId: { studentId: req.student.id, courseId: course.id } };
    const existing = await prisma.wishlist.findUnique({ where: key });
    if (existing) await prisma.wishlist.delete({ where: key });
    else await prisma.wishlist.create({ data: { studentId: req.student.id, courseId: course.id } });

    const wishlist = await prisma.wishlist.findMany({
      where: { studentId: req.student.id },
      orderBy: { createdAt: "asc" },
    });
    res.json({ wishlist: wishlist.map((w) => w.courseId) });
  })
);

// @route POST /api/students/progress/:courseId (toggle a module's completion state)
// Body: { moduleIndex } -> recalculates progress % from course.modules.length
router.post(
  "/progress/:courseId",
  protectStudent,
  asyncHandler(async (req, res) => {
    const { moduleIndex } = req.body;
    const enrollment = req.student.enrolledCourses.find((e) => e.courseId === req.params.courseId);
    if (!enrollment) {
      res.status(404);
      throw new Error("You are not enrolled in this course");
    }

    const course = await findById("Course", req.params.courseId);
    const totalModules = course?.modules?.length || 0;
    if (totalModules === 0) {
      res.status(400);
      throw new Error("This course has no trackable modules yet");
    }

    const index = Number(moduleIndex);
    if (!Number.isInteger(index) || index < 0 || index >= totalModules) {
      res.status(400);
      throw new Error("Invalid module index");
    }
    const completed = enrollment.completedModules || [];
    const completedModules = completed.includes(index) ? completed.filter((i) => i !== index) : [...completed, index];

    const updated = await prisma.studentCourse.update({
      where: { id: enrollment.id },
      data: { completedModules, progress: Math.round((completedModules.length / totalModules) * 100) },
    });

    res.json({ progress: updated.progress, completedModules: updated.completedModules });
  })
);

module.exports = router;
