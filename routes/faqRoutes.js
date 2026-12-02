const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const faqs = await prisma.faq.findMany({ where: { published: true }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
    res.json(toJSON("Faq", faqs));
  })
);

router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const faq = await prisma.faq.create({ data: input("Faq", req.body) });
    res.status(201).json(toJSON("Faq", faq));
  })
);

router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const faq = await updateById("Faq", req.params.id, req.body);
    if (!faq) {
      res.status(404);
      throw new Error("FAQ not found");
    }
    res.json(toJSON("Faq", faq));
  })
);

router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    await deleteById("Faq", req.params.id);
    res.json({ message: "FAQ removed" });
  })
);

module.exports = router;
