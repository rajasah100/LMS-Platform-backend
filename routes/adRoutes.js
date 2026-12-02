const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/ads/active (public) - the current banner ad, or null if none is active
router.get(
  "/active",
  asyncHandler(async (req, res) => {
    const ad = await prisma.ad.findFirst({ where: { active: true }, orderBy: { createdAt: "desc" } });
    res.json(toJSON("Ad", ad) || null);
  })
);

// @route GET /api/ads (admin only)
router.get(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const ads = await prisma.ad.findMany({ orderBy: { createdAt: "desc" } });
    res.json(toJSON("Ad", ads));
  })
);

// @route POST /api/ads (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const ad = await prisma.ad.create({ data: input("Ad", req.body) });
    res.status(201).json(toJSON("Ad", ad));
  })
);

// @route PUT /api/ads/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const ad = await updateById("Ad", req.params.id, req.body);
    if (!ad) {
      res.status(404);
      throw new Error("Ad not found");
    }
    res.json(toJSON("Ad", ad));
  })
);

// @route DELETE /api/ads/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const ad = await deleteById("Ad", req.params.id);
    if (!ad) {
      res.status(404);
      throw new Error("Ad not found");
    }
    res.json({ message: "Ad removed" });
  })
);

module.exports = router;
