const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/hero-banners (public)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const banners = await prisma.heroBanner.findMany({ where: { published: true }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
    res.json(toJSON("HeroBanner", banners));
  })
);

// @route POST /api/hero-banners (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const banner = await prisma.heroBanner.create({ data: input("HeroBanner", req.body) });
    res.status(201).json(toJSON("HeroBanner", banner));
  })
);

// @route PUT /api/hero-banners/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const banner = await updateById("HeroBanner", req.params.id, req.body);
    if (!banner) {
      res.status(404);
      throw new Error("Banner not found");
    }
    res.json(toJSON("HeroBanner", banner));
  })
);

// @route DELETE /api/hero-banners/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const banner = await deleteById("HeroBanner", req.params.id);
    if (!banner) {
      res.status(404);
      throw new Error("Banner not found");
    }
    res.json({ message: "Banner removed" });
  })
);

module.exports = router;
