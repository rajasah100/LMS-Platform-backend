const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { startLiveClassReminders } = require("./utils/liveClassReminders");

dotenv.config();

const app = express();

// The public site (CLIENT_URL) and the admin panel (ADMIN_URL) are separate
// apps on separate origins, so both need to be allowed.
// Each may be a comma-separated list (e.g. Vercel URL + custom domain).
// Trailing slashes are stripped because the browser's Origin header never
// has one, and "https://site.com/" would otherwise never match.
const parseOrigins = (value) =>
  (value || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
const clientOrigins = [
  ...parseOrigins(process.env.CLIENT_URL),
  "https://achieverpath.com",
  "https://www.achieverpath.com",
];
const adminOrigins = parseOrigins(process.env.ADMIN_URL);
const allowedOriginsWithWwwAliases = [
  ...clientOrigins.flatMap((origin) => {
    const withoutWww = origin.replace(/^(https?:\/\/)www\./i, "$1");
    const withWww = withoutWww.replace(/^(https?:\/\/)/i, "$1www.");
    return [...new Set([origin, withoutWww, withWww])];
  }),
  ...adminOrigins,
];
app.use(cors({ origin: allowedOriginsWithWwwAliases.length ? allowedOriginsWithWwwAliases : "*" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting on auth and public write endpoints to slow down abuse/brute force.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false });
const writeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });

app.get("/", (req, res) => res.send("AchieverPath API is running..."));

// Only the credential endpoints are rate limited. Applying the limiter to the
// whole router also throttled /me (called on every page load), and a 429
// there logged signed-in users out.
app.use(["/api/auth/login", "/api/auth/register", "/api/students/login", "/api/students/register", "/api/mentor-auth/login"], authLimiter);
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/mentor-auth", require("./routes/mentorAuthRoutes"));
app.use("/api/mentor", require("./routes/mentorClassRoutes"));
app.use("/api/students", require("./routes/studentAuthRoutes"));
app.use("/api/courses", require("./routes/courseRoutes"));
app.use("/api/mentors", require("./routes/mentorRoutes"));
app.use("/api/alumni", require("./routes/alumniRoutes"));
app.use("/api/projects", require("./routes/projectRoutes"));
app.use("/api/payment", require("./routes/paymentRoutes"));
app.use("/api/testimonials", require("./routes/testimonialRoutes"));
app.use("/api/reviews", require("./routes/reviewRoutes"));
app.use("/api/coupons", require("./routes/couponRoutes"));
app.use("/api/faqs", require("./routes/faqRoutes"));
app.use("/api/newsletter", writeLimiter, require("./routes/newsletterRoutes"));
app.use("/api/posts", require("./routes/postRoutes"));
app.use("/api/jobs", require("./routes/jobRoutes"));
app.use("/api/search", require("./routes/searchRoutes"));
app.use("/api/export", require("./routes/exportRoutes"));
app.use("/api/broadcast", require("./routes/broadcastRoutes"));
app.use("/api/contact", writeLimiter, require("./routes/contactRoutes"));
app.use("/api/upload", require("./routes/uploadRoutes"));
app.use("/api/live-classes", require("./routes/liveClassRoutes"));
app.use("/api/partners", require("./routes/partnerRoutes"));
app.use("/api/hero-banners", require("./routes/heroBannerRoutes"));
app.use("/api/ads", require("./routes/adRoutes"));
app.use("/api/site-stats", require("./routes/siteStatsRoutes"));
app.use("/api/site-settings", require("./routes/siteSettingsRoutes"));
app.use("/api/skills", require("./routes/skillRoutes"));
app.use("/api/training-steps", require("./routes/trainingStepRoutes"));
app.use("/api/resources", require("./routes/resourceRoutes"));

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  startLiveClassReminders();
});
