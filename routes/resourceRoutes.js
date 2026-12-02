const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/resources (public - Library page, optional ?category=)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const where = { published: true };
    if (req.query.category) where.category = String(req.query.category);
    const resources = await prisma.resource.findMany({ where, orderBy: [{ order: "asc" }, { createdAt: "desc" }] });
    res.json(toJSON("Resource", resources));
  })
);

// @route POST /api/resources (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const resource = await prisma.resource.create({ data: input("Resource", req.body) });
    res.status(201).json(toJSON("Resource", resource));
  })
);

// @route PUT /api/resources/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const resource = await updateById("Resource", req.params.id, req.body);
    if (!resource) {
      res.status(404);
      throw new Error("Resource not found");
    }
    res.json(toJSON("Resource", resource));
  })
);

// @route DELETE /api/resources/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const resource = await deleteById("Resource", req.params.id);
    if (!resource) {
      res.status(404);
      throw new Error("Resource not found");
    }
    res.json({ message: "Resource removed" });
  })
);

module.exports = router;
