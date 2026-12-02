const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/skills (public)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const skills = await prisma.skill.findMany({ where: { published: true }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
    res.json(toJSON("Skill", skills));
  })
);

// @route POST /api/skills (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const skill = await prisma.skill.create({ data: input("Skill", req.body) });
    res.status(201).json(toJSON("Skill", skill));
  })
);

// @route PUT /api/skills/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const skill = await updateById("Skill", req.params.id, req.body);
    if (!skill) {
      res.status(404);
      throw new Error("Skill not found");
    }
    res.json(toJSON("Skill", skill));
  })
);

// @route DELETE /api/skills/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const skill = await deleteById("Skill", req.params.id);
    if (!skill) {
      res.status(404);
      throw new Error("Skill not found");
    }
    res.json({ message: "Skill removed" });
  })
);

module.exports = router;
