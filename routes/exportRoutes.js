const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { protect } = require("../middleware/auth");

const router = express.Router();

const toCsv = (rows, columns) => {
  const header = columns.join(",");
  const escape = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((row) => columns.map((c) => escape(row[c])).join(","));
  return [header, ...lines].join("\n");
};

// @route GET /api/export/inquiries.csv (admin only)
router.get(
  "/inquiries.csv",
  protect,
  asyncHandler(async (req, res) => {
    const contacts = await prisma.contact.findMany({ orderBy: { createdAt: "desc" } });
    const rows = contacts.map((c) => ({
      name: c.name, email: c.email, phone: c.phone, courseInterested: c.courseInterested,
      message: c.message, status: c.status, createdAt: c.createdAt,
    }));
    const csv = toCsv(rows, ["name", "email", "phone", "courseInterested", "message", "status", "createdAt"]);
    res.header("Content-Type", "text/csv");
    res.attachment("inquiries.csv");
    res.send(csv);
  })
);

// @route GET /api/export/enrollments.csv (admin only)
router.get(
  "/enrollments.csv",
  protect,
  asyncHandler(async (req, res) => {
    const enrollments = await prisma.enrollment.findMany({
      include: { course: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
    });
    const rows = enrollments.map((e) => ({
      name: e.name, email: e.email, phone: e.phone, course: e.course?.title,
      status: e.status, couponCode: e.couponCode, createdAt: e.createdAt,
    }));
    const csv = toCsv(rows, ["name", "email", "phone", "course", "status", "couponCode", "createdAt"]);
    res.header("Content-Type", "text/csv");
    res.attachment("enrollments.csv");
    res.send(csv);
  })
);

module.exports = router;
