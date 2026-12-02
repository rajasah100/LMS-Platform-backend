const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/projects (public - list, filter by category/featured)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { category, featured } = req.query;
    const where = { published: true };
    if (category) where.category = String(category);
    if (featured) where.featured = featured === "true";
    const projects = await prisma.project.findMany({ where, orderBy: [{ order: "asc" }, { createdAt: "desc" }] });
    res.json(toJSON("Project", projects));
  })
);

// @route POST /api/projects (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const project = await prisma.project.create({ data: input("Project", req.body) });
    res.status(201).json(toJSON("Project", project));
  })
);

// @route PUT /api/projects/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const project = await updateById("Project", req.params.id, req.body);
    if (!project) {
      res.status(404);
      throw new Error("Project not found");
    }
    res.json(toJSON("Project", project));
  })
);

// @route DELETE /api/projects/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const project = await deleteById("Project", req.params.id);
    if (!project) {
      res.status(404);
      throw new Error("Project not found");
    }
    res.json({ message: "Project removed" });
  })
);

module.exports = router;
