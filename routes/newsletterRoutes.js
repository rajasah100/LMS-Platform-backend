const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = input("NewsletterSubscriber", req.body);
    const exists = await prisma.newsletterSubscriber.findUnique({ where: { email: data.email } });
    if (exists) {
      return res.json({ message: "You're already subscribed!" });
    }
    await prisma.newsletterSubscriber.create({ data });
    res.status(201).json({ message: "Subscribed! Watch your inbox for updates." });
  })
);

router.get(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const subs = await prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" } });
    res.json(toJSON("NewsletterSubscriber", subs));
  })
);

module.exports = router;
