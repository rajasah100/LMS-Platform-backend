const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route GET /api/partners (public)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const partners = await prisma.partner.findMany({ where: { published: true }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
    res.json(toJSON("Partner", partners));
  })
);

// @route POST /api/partners (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const partner = await prisma.partner.create({ data: input("Partner", req.body) });
    res.status(201).json(toJSON("Partner", partner));
  })
);

// @route PUT /api/partners/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const partner = await updateById("Partner", req.params.id, req.body);
    if (!partner) {
      res.status(404);
      throw new Error("Partner not found");
    }
    res.json(toJSON("Partner", partner));
  })
);

// @route DELETE /api/partners/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const partner = await deleteById("Partner", req.params.id);
    if (!partner) {
      res.status(404);
      throw new Error("Partner not found");
    }
    res.json({ message: "Partner removed" });
  })
);

module.exports = router;
