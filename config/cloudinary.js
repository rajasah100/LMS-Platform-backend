const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "achieverpath",
    allowed_formats: ["jpg", "jpeg", "png", "webp"],
    transformation: [{ width: 1200, crop: "limit" }],
  },
});

// Raw-document storage (course syllabus PDFs, etc.) — no image transforms.
// Unlike image/video, Cloudinary raw delivery reads the file extension
// straight off the public_id, so it must be baked in explicitly here —
// otherwise the auto-generated id has no ".pdf" suffix and the file
// downloads without a recognizable format.
const docStorage = new CloudinaryStorage({
  cloudinary,
  params: (req, file) => {
    const base = file.originalname
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .slice(0, 80);
    return {
      folder: "achieverpath/documents",
      resource_type: "raw",
      allowed_formats: ["pdf"],
      public_id: `${Date.now()}-${base}.pdf`,
    };
  },
});

// Video storage for course modules — Cloudinary tracks format for video
// resources itself (unlike raw), so no manual extension handling needed.
const videoStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "achieverpath/videos",
    resource_type: "video",
    allowed_formats: ["mp4", "mov", "webm", "avi", "mkv"],
  },
});

module.exports = { cloudinary, storage, docStorage, videoStorage };
