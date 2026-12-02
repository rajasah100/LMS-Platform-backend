const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { sendMail } = require("../utils/mailer");
const { protect } = require("../middleware/auth");

const router = express.Router();

const BATCH_SIZE = 50; // eSewa/most SMTP providers cap recipients per send

// @route POST /api/broadcast (admin only)
// Body: { subject, message, audience: "students" | "subscribers" | "both" | "mentors" }
// Sends a bulk email via BCC batches. SMS broadcast is not included — it
// requires a paid SMS gateway (e.g. Sparrow SMS, Twilio) with its own
// account/credentials, which this project does not provision.
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const { subject, message, audience } = req.body;
    if (!subject || !message) {
      res.status(400);
      throw new Error("Subject and message are required");
    }

    let recipients = [];
    if (audience === "students" || audience === "both") {
      const students = await prisma.student.findMany({ select: { email: true } });
      recipients.push(...students.map((s) => s.email));
    }
    if (audience === "subscribers" || audience === "both") {
      const subs = await prisma.newsletterSubscriber.findMany({ select: { email: true } });
      recipients.push(...subs.map((s) => s.email));
    }
    if (audience === "mentors") {
      const mentors = await prisma.mentor.findMany({
        where: { AND: [{ email: { not: null } }, { email: { not: "" } }] },
        select: { email: true },
      });
      recipients.push(...mentors.map((m) => m.email));
    }
    recipients = [...new Set(recipients)];

    if (recipients.length === 0) {
      res.status(400);
      throw new Error("No recipients found for this audience");
    }

    const html = `<div>${message.replace(/\n/g, "<br/>")}</div><p style="color:#888;font-size:12px;margin-top:24px">— Team AchieverPath</p>`;

    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
      const batch = recipients.slice(i, i + BATCH_SIZE);
      await sendMail({
        to: process.env.MAIL_FROM, // send to self, actual recipients in bcc so no one sees each other's email
        bcc: batch,
        subject,
        html,
      });
    }

    res.json({ message: `Broadcast sent to ${recipients.length} recipient(s)` });
  })
);

module.exports = router;
