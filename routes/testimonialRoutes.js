const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const testimonials = await prisma.testimonial.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } });
    res.json(toJSON("Testimonial", testimonials));
  })
);

router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const testimonial = await prisma.testimonial.create({ data: input("Testimonial", req.body) });
    res.status(201).json(toJSON("Testimonial", testimonial));
  })
);

router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const testimonial = await updateById("Testimonial", req.params.id, req.body);
    if (!testimonial) {
      res.status(404);
      throw new Error("Testimonial not found");
    }
    res.json(toJSON("Testimonial", testimonial));
  })
);

router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    await deleteById("Testimonial", req.params.id);
    res.json({ message: "Testimonial removed" });
  })
);

module.exports = router;
