const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, updateById, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const posts = await prisma.post.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } });
    res.json(toJSON("Post", posts));
  })
);

router.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const post = await prisma.post.findUnique({ where: { slug: req.params.slug.toLowerCase() } });
    if (!post) {
      res.status(404);
      throw new Error("Post not found");
    }
    res.json(toJSON("Post", post));
  })
);

router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const post = await prisma.post.create({ data: input("Post", req.body) });
    res.status(201).json(toJSON("Post", post));
  })
);

router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const post = await updateById("Post", req.params.id, req.body);
    if (!post) {
      res.status(404);
      throw new Error("Post not found");
    }
    res.json(toJSON("Post", post));
  })
);

router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    await deleteById("Post", req.params.id);
    res.json({ message: "Post removed" });
  })
);

module.exports = router;
