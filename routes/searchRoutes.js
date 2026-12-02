const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { toJSON } = require("../utils/model");

const router = express.Router();

// @route GET /api/search?q=... (public)
// Simple case-insensitive text match across courses, mentors, and projects.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || "").trim();
    if (!q) return res.json({ courses: [], mentors: [], projects: [] });

    const match = { contains: q, mode: "insensitive" };
    // Prisma can only match whole array elements, so partial matches inside
    // tech_stack need raw SQL. Wildcards are escaped so q is matched literally.
    const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    const techStackMatches = await prisma.$queryRaw`
      SELECT id FROM projects
      WHERE published AND array_to_string(tech_stack, ' ') ILIKE ${pattern}
      LIMIT 8`;

    const [courses, mentors, projects] = await Promise.all([
      prisma.course.findMany({
        where: { published: true, OR: [{ title: match }, { shortDescription: match }, { category: match }] },
        take: 8,
      }),
      prisma.mentor.findMany({ where: { published: true, OR: [{ name: match }, { title: match }] }, take: 8 }),
      prisma.project.findMany({
        where: {
          published: true,
          OR: [{ title: match }, { description: match }, { id: { in: techStackMatches.map((p) => p.id) } }],
        },
        take: 8,
      }),
    ]);

    res.json({
      courses: toJSON("Course", courses),
      mentors: toJSON("Mentor", mentors),
      projects: toJSON("Project", projects),
    });
  })
);

module.exports = router;
