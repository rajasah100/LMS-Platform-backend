const express = require("express");
const multer = require("multer");
const { storage, docStorage, videoStorage, cloudinary } = require("../config/cloudinary");
const { protect } = require("../middleware/auth");

const router = express.Router();
const upload = multer({ storage });
const uploadDoc = multer({
  storage: docStorage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Only PDF files are allowed"));
    }
    cb(null, true);
  },
});
const uploadVideo = multer({
  storage: videoStorage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB — matches Cloudinary's free-plan per-file ceiling
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("video/")) {
      return cb(new Error("Only video files are allowed"));
    }
    cb(null, true);
  },
});

// @route POST /api/upload  (admin only - single image upload, used for course thumbnails etc.)
router.post("/", protect, upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "No file uploaded" });
  }
  res.status(201).json({
    url: req.file.path,
    publicId: req.file.filename,
  });
});

// @route POST /api/upload/document  (admin only - PDF upload, used for course syllabus)
router.post("/document", protect, uploadDoc.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "No file uploaded" });
  }
  res.status(201).json({
    url: req.file.path,
    publicId: req.file.filename,
  });
});

// @route POST /api/upload/video  (admin only - video upload, used for course modules)
router.post("/video", protect, uploadVideo.single("video"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "No file uploaded" });
  }
  res.status(201).json({
    url: req.file.path,
    publicId: req.file.filename,
  });
});

// @route DELETE /api/upload/:publicId  (admin only)
router.delete("/:publicId", protect, async (req, res) => {
  try {
    await cloudinary.uploader.destroy(`achieverpath/${req.params.publicId}`);
    res.json({ message: "Image deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
