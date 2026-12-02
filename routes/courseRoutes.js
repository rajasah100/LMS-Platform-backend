const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");
const { optionalStudentAuth } = require("../middleware/optionalStudentAuth");

const FREE_PREVIEW_COUNT = 3;

const router = express.Router();

// @route GET /api/courses  (public - list, filter by category/featured)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { category, featured } = req.query;
    const where = { published: true };
    if (category) where.category = String(category);
    if (featured) where.featured = featured === "true";
    const courses = await prisma.course.findMany({ where, orderBy: { createdAt: "desc" } });

    // Strip video URLs from the list view — only titles are needed for the
    // "View Modules" syllabus preview here; actual playback access is
    // decided on the course detail route below.
    const stripped = courses.map((c) => {
      const obj = toJSON("Course", c);
      obj.modules = (obj.modules || []).map((m) => ({ title: m.title }));
      return obj;
    });

    res.json(stripped);
  })
);

// @route GET /api/courses/admin/all (admin only)
// Full course data for the admin editor — every course including drafts,
// with module video URLs intact (the public list above strips them, so
// editing from that list would save the course without its videos).
router.get(
  "/admin/all",
  protect,
  asyncHandler(async (req, res) => {
    const courses = await prisma.course.findMany({ orderBy: { createdAt: "desc" } });
    res.json(toJSON("Course", courses));
  })
);

// @route GET /api/courses/:slug (public, but checks for an optional student token)
// The first FREE_PREVIEW_COUNT modules are always watchable. The rest only
// include a videoUrl if the requesting student has a confirmed enrollment
// for this course — otherwise they come back locked (no videoUrl).
router.get(
  "/:slug",
  optionalStudentAuth,
  asyncHandler(async (req, res) => {
    const course = await prisma.course.findUnique({ where: { slug: req.params.slug.toLowerCase() } });
    if (!course) {
      res.status(404);
      throw new Error("Course not found");
    }

    // Free courses (final price 0) are fully open — no enrollment needed to watch.
    const isFree = (course.discountPrice ?? course.price) <= 0;
    const hasFullAccess = req.admin || isFree
      ? true
      : req.student
      ? req.student.enrolledCourses.some((e) => e.courseId === course.id)
      : false;

    const courseObj = toJSON("Course", course);
    courseObj.modules = (courseObj.modules || []).map((m, i) => {
      const isFreePreview = i < FREE_PREVIEW_COUNT;
      const unlocked = isFreePreview || hasFullAccess;
      return {
        title: m.title,
        subtitle: m.subtitle,
        videoUrl: unlocked ? m.videoUrl : null,
        locked: !unlocked,
        preview: isFreePreview,
      };
    });

    res.json(courseObj);
  })
);

// @route POST /api/courses (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const course = await prisma.course.create({ data: input("Course", req.body) });
    res.status(201).json(toJSON("Course", course));
  })
);

// @route PUT /api/courses/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const course = await updateById("Course", req.params.id, req.body);
    if (!course) {
      res.status(404);
      throw new Error("Course not found");
    }
    res.json(toJSON("Course", course));
  })
);

// @route DELETE /api/courses/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const course = await deleteById("Course", req.params.id);
    if (!course) {
      res.status(404);
      throw new Error("Course not found");
    }
    res.json({ message: "Course removed" });
  })
);

module.exports = router;
