const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

const FIELDS = ["facebook", "instagram", "linkedin", "youtube", "discord", "contactPhone", "contactAddress", "contactEmail"];

const getOrCreateSettings = async () =>
  (await prisma.siteSettings.findFirst({ orderBy: { createdAt: "asc" } })) ||
  prisma.siteSettings.create({ data: {} });

// @route GET /api/site-settings (public)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const settings = await getOrCreateSettings();
    res.json(toJSON("SiteSettings", settings));
  })
);

// @route PUT /api/site-settings (admin only)
router.put(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const { id } = await getOrCreateSettings();
    const body = Object.fromEntries(FIELDS.map((f) => [f, req.body[f]]));
    const settings = await prisma.siteSettings.update({
      where: { id },
      data: input("SiteSettings", body, { partial: true }),
    });
    res.json(toJSON("SiteSettings", settings));
  })
);

module.exports = router;
