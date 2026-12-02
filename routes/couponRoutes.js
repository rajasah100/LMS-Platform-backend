const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route POST /api/coupons/validate (public) - body: { code, amount }
router.post(
  "/validate",
  asyncHandler(async (req, res) => {
    const { code } = req.body;
    const coupon = await prisma.coupon.findFirst({
      where: { code: String(code || "").toUpperCase().trim(), active: true },
    });
    if (!coupon) {
      res.status(404);
      throw new Error("Invalid or expired coupon code");
    }
    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      res.status(400);
      throw new Error("This coupon has expired");
    }
    if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
      res.status(400);
      throw new Error("This coupon has reached its usage limit");
    }
    res.json({ code: coupon.code, discountType: coupon.discountType, discountValue: coupon.discountValue });
  })
);

// @route GET /api/coupons/active (public) - most recent usable coupon, for the site-wide promo popup
router.get(
  "/active",
  asyncHandler(async (req, res) => {
    const coupon = await prisma.coupon.findFirst({
      where: {
        active: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { createdAt: "desc" },
    });

    if (!coupon || (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses)) {
      return res.json(null);
    }

    res.json({
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      expiresAt: coupon.expiresAt,
    });
  })
);

// @route GET /api/coupons (admin only)
router.get(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
    res.json(toJSON("Coupon", coupons));
  })
);

// @route POST /api/coupons (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const coupon = await prisma.coupon.create({ data: input("Coupon", req.body) });
    res.status(201).json(toJSON("Coupon", coupon));
  })
);

// @route PUT /api/coupons/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const coupon = await updateById("Coupon", req.params.id, req.body);
    if (!coupon) {
      res.status(404);
      throw new Error("Coupon not found");
    }
    res.json(toJSON("Coupon", coupon));
  })
);

// @route DELETE /api/coupons/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    await deleteById("Coupon", req.params.id);
    res.json({ message: "Coupon removed" });
  })
);

module.exports = router;
