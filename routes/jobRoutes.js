const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, findById, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const jobs = await prisma.jobPosting.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } });
    res.json(toJSON("JobPosting", jobs));
  })
);

// @route GET /api/jobs/:id (public) - a single published job, for its detail page
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const job = await findById("JobPosting", req.params.id);
    if (!job || !job.published) {
      res.status(404);
      throw new Error("Job not found");
    }
    res.json(toJSON("JobPosting", job));
  })
);

router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const job = await prisma.jobPosting.create({ data: input("JobPosting", req.body) });
    res.status(201).json(toJSON("JobPosting", job));
  })
);

router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const job = await updateById("JobPosting", req.params.id, req.body);
    if (!job) {
      res.status(404);
      throw new Error("Job not found");
    }
    res.json(toJSON("JobPosting", job));
  })
);

router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    await deleteById("JobPosting", req.params.id);
    res.json({ message: "Job removed" });
  })
);

module.exports = router;
