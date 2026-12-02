const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, isValidId, deleteById } = require("../utils/model");
const { protectStudent } = require("../middleware/studentAuth");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/reviews/course/:courseId (public)
router.get(
  "/course/:courseId",
  asyncHandler(async (req, res) => {
    const reviews = isValidId(req.params.courseId)
      ? await prisma.review.findMany({
          where: { courseId: req.params.courseId, published: true },
          orderBy: { createdAt: "desc" },
        })
      : [];
    res.json(toJSON("Review", reviews));
  })
);

// @route POST /api/reviews (student only)
router.post(
  "/",
  protectStudent,
  asyncHandler(async (req, res) => {
    const { courseId, rating, comment } = req.body;

    const isEnrolled = req.student.enrolledCourses.some((e) => e.courseId === courseId);
    if (!isEnrolled) {
      res.status(403);
      throw new Error("Only students who've purchased this course can leave a review");
    }

    const review = await prisma.review.create({
      data: input("Review", {
        course: courseId,
        student: req.student.id,
        name: req.student.name,
        rating,
        comment,
      }),
    });
    res.status(201).json(toJSON("Review", review));
  })
);

// @route DELETE /api/reviews/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    await deleteById("Review", req.params.id);
    res.json({ message: "Review removed" });
  })
);

module.exports = router;
