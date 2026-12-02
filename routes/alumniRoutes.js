const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/alumni (public)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const alumni = await prisma.alumni.findMany({ where: { published: true }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
    res.json(toJSON("Alumni", alumni));
  })
);

// @route POST /api/alumni (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const alumnus = await prisma.alumni.create({ data: input("Alumni", req.body) });
    res.status(201).json(toJSON("Alumni", alumnus));
  })
);

// @route PUT /api/alumni/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const alumnus = await updateById("Alumni", req.params.id, req.body);
    if (!alumnus) {
      res.status(404);
      throw new Error("Alumnus not found");
    }
    res.json(toJSON("Alumni", alumnus));
  })
);

// @route DELETE /api/alumni/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const alumnus = await deleteById("Alumni", req.params.id);
    if (!alumnus) {
      res.status(404);
      throw new Error("Alumnus not found");
    }
    res.json({ message: "Alumnus removed" });
  })
);

module.exports = router;
