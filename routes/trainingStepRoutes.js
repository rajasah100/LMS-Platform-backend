const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/training-steps (public)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const steps = await prisma.trainingStep.findMany({ where: { published: true }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
    res.json(toJSON("TrainingStep", steps));
  })
);

// @route POST /api/training-steps (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const step = await prisma.trainingStep.create({ data: input("TrainingStep", req.body) });
    res.status(201).json(toJSON("TrainingStep", step));
  })
);

// @route PUT /api/training-steps/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const step = await updateById("TrainingStep", req.params.id, req.body);
    if (!step) {
      res.status(404);
      throw new Error("Training step not found");
    }
    res.json(toJSON("TrainingStep", step));
  })
);

// @route DELETE /api/training-steps/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const step = await deleteById("TrainingStep", req.params.id);
    if (!step) {
      res.status(404);
      throw new Error("Training step not found");
    }
    res.json({ message: "Training step removed" });
  })
);

module.exports = router;
