const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

const FIELDS = ["studentsTrained", "placementRate", "qualifiedMentors", "hiringPartners"];

const getOrCreateStats = async () =>
  (await prisma.siteStats.findFirst({ orderBy: { createdAt: "asc" } })) || prisma.siteStats.create({ data: {} });

// @route GET /api/site-stats (public)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const stats = await getOrCreateStats();
    res.json(toJSON("SiteStats", stats));
  })
);

// @route PUT /api/site-stats (admin only)
router.put(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const { id } = await getOrCreateStats();
    const body = Object.fromEntries(FIELDS.map((f) => [f, req.body[f]]));
    const stats = await prisma.siteStats.update({
      where: { id },
      data: input("SiteStats", body, { partial: true }),
    });
    res.json(toJSON("SiteStats", stats));
  })
);

module.exports = router;
