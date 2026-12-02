const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, findById, updateById } = require("../utils/model");
const { sendMail } = require("../utils/mailer");
const { protect } = require("../middleware/auth");
const { protectStudent } = require("../middleware/studentAuth");

const router = express.Router();

// @route POST /api/contact  (public - contact/inquiry form)
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { name, email, phone, courseInterested, message } = req.body;

    if (!name || !email || !message) {
      res.status(400);
      throw new Error("Name, email and message are required");
    }

    const contact = await prisma.contact.create({
      data: input("Contact", { name, email, phone, courseInterested, message }),
    });

    // Notification emails are best-effort — a broken/misconfigured SMTP
    // setup should never fail the form submission itself, since the
    // contact record is already saved by this point.
    try {
      // Notify admin
      await sendMail({
        to: process.env.CONTACT_RECEIVER,
        subject: `New inquiry from ${name} - AchieverPath`,
        replyTo: email,
        html: `
          <h2>New Contact Form Submission</h2>
          <p><b>Name:</b> ${name}</p>
          <p><b>Email:</b> ${email}</p>
          <p><b>Phone:</b> ${phone || "N/A"}</p>
          <p><b>Course Interested:</b> ${courseInterested || "N/A"}</p>
          <p><b>Message:</b> ${message}</p>
        `,
      });

      // Auto-reply to user
      await sendMail({
        to: email,
        subject: "Thanks for reaching out to AchieverPath!",
        html: `
          <h2>Hi ${name},</h2>
          <p>Thanks for contacting AchieverPath. Our team has received your message and will get back to you within 24 hours.</p>
          <p>— Team AchieverPath</p>
        `,
      });
    } catch (err) {
      console.error("Contact form notification email failed:", err.message);
    }

    res.status(201).json({ message: "Message sent successfully", contact: toJSON("Contact", contact) });
  })
);

// @route GET /api/contact (admin only)
router.get(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const contacts = await prisma.contact.findMany({ orderBy: { createdAt: "desc" } });
    res.json(toJSON("Contact", contacts));
  })
);

// @route GET /api/contact/enrollments (admin only)
router.get(
  "/enrollments",
  protect,
  asyncHandler(async (req, res) => {
    const enrollments = await prisma.enrollment.findMany({
      include: { course: { select: { id: true, title: true, price: true, discountPrice: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json(toJSON("Enrollment", enrollments));
  })
);

// @route POST /api/contact/enroll (student must be logged in)
router.post(
  "/enroll",
  protectStudent,
  asyncHandler(async (req, res) => {
    const {
      name, email, phone, city, courseId, couponCode,
      education, experience, profession, schedule, paymentPlan, goals,
    } = req.body;
    const course = await findById("Course", courseId);
    if (!course) {
      res.status(404);
      throw new Error("Course not found");
    }

    const fields = input("Enrollment", {
      name, email, phone, city, course: course.id, student: req.student.id, couponCode,
      education, experience, profession, schedule, paymentPlan, goals,
    });

    // Free courses need no payment or review: confirm straight away and add
    // the course to the student's "My Learning".
    const isFree = (course.discountPrice ?? course.price) <= 0;
    if (isFree) {
      const enrollment = await prisma.$transaction(async (tx) => {
        const created = await tx.enrollment.create({ data: { ...fields, status: "confirmed" } });
        await tx.studentCourse.upsert({
          where: { studentId_courseId: { studentId: req.student.id, courseId: course.id } },
          create: { studentId: req.student.id, courseId: course.id },
          update: {},
        });
        return created;
      });

      // Separate try blocks: if one email fails, the other still goes out.
      try {
        await sendMail({
          to: process.env.CONTACT_RECEIVER,
          subject: `New free enrollment: ${course.title}`,
          replyTo: email,
          html: `
            <h2>New Free Course Enrollment</h2>
            <p><b>Course:</b> ${course.title}</p>
            <p><b>Name:</b> ${name}</p>
            <p><b>Email:</b> ${email}</p>
            <p><b>Phone:</b> ${phone || "N/A"}</p>
            <p><b>City:</b> ${city || "N/A"}</p>
            <p><b>Education:</b> ${education || "N/A"}</p>
            <p><b>Experience:</b> ${experience || "N/A"}</p>
            <p><b>Goals:</b> ${goals || "N/A"}</p>
            <p>No action needed — free enrollments get access automatically. This learner is a good lead for a paid course.</p>
          `,
        });
      } catch (err) {
        console.error("Free enrollment admin email failed:", err.message);
      }
      try {
        await sendMail({
          to: email,
          subject: `You're in! ${course.title} - AchieverPath`,
          html: `<p>Hi ${name},</p><p>You're enrolled in <b>${course.title}</b> — it's free, so you can start right away. Open your My Learning dashboard to watch the lessons and track your progress.</p>`,
        });
      } catch (err) {
        console.error("Free enrollment email failed:", err.message);
      }

      return res
        .status(201)
        .json({ message: "Enrolled", autoApproved: true, enrollment: toJSON("Enrollment", enrollment) });
    }

    const enrollment = await prisma.enrollment.create({ data: fields });

    // Best-effort — the enrollment request is already saved by this point,
    // so a broken mail server shouldn't fail the submission.
    try {
      await sendMail({
        to: process.env.CONTACT_RECEIVER,
        subject: `New enrollment request awaiting approval: ${course.title}`,
        replyTo: email,
        html: `
          <h2>New Enrollment Request — Awaiting Your Approval</h2>
          <p><b>Course:</b> ${course.title}</p>
          <p><b>Name:</b> ${name}</p>
          <p><b>Email:</b> ${email}</p>
          <p><b>Phone:</b> ${phone}</p>
          <p><b>City:</b> ${city || "N/A"}</p>
          <p><b>Education:</b> ${education || "N/A"}</p>
          <p><b>Experience:</b> ${experience || "N/A"}</p>
          <p><b>Profession:</b> ${profession || "N/A"}</p>
          <p><b>Preferred Schedule:</b> ${schedule || "N/A"}</p>
          <p><b>Payment Plan:</b> ${paymentPlan || "N/A"}</p>
          <p><b>Goals:</b> ${goals || "N/A"}</p>
          <p>Approve this student in the admin dashboard's Inquiries tab to grant them course access.</p>
        `,
      });

      await sendMail({
        to: email,
        subject: `You're almost in! ${course.title} - AchieverPath`,
        html: `<p>Hi ${name},</p><p>We've received your enrollment request for <b>${course.title}</b>. Our team will review it and grant you access once approved — you'll get an email as soon as that happens.</p>`,
      });
    } catch (err) {
      console.error("Enrollment request notification email failed:", err.message);
    }

    res.status(201).json({ message: "Enrollment request submitted", enrollment: toJSON("Enrollment", enrollment) });
  })
);

// @route PUT /api/contact/enrollments/:id/approve (admin only)
// Grants the student access to the course's video lectures.
router.put(
  "/enrollments/:id/approve",
  protect,
  asyncHandler(async (req, res) => {
    const existing = await findById("Enrollment", req.params.id);
    if (!existing) {
      res.status(404);
      throw new Error("Enrollment not found");
    }

    const enrollment = await prisma.$transaction(async (tx) => {
      const updated = await tx.enrollment.update({
        where: { id: existing.id },
        data: { status: "confirmed" },
        include: { course: { select: { id: true, title: true } } },
      });
      if (updated.studentId && updated.courseId) {
        await tx.studentCourse.upsert({
          where: { studentId_courseId: { studentId: updated.studentId, courseId: updated.courseId } },
          create: { studentId: updated.studentId, courseId: updated.courseId },
          update: {},
        });
      }
      return updated;
    });

    const courseTitle = enrollment.course?.title || "your course";

    // Best-effort — the student already has access by this point (saved
    // above), so a broken mail server shouldn't make the approve action
    // itself look like it failed.
    try {
      await sendMail({
        to: enrollment.email,
        subject: `You're in! Access granted for ${courseTitle}`,
        html: `<p>Hi ${enrollment.name},</p><p>Great news — you've been approved for <b>${courseTitle}</b>. Log in to your My Learning dashboard to start watching lessons.</p>`,
      });
    } catch (err) {
      console.error("Enrollment approval notification email failed:", err.message);
    }

    res.json({ message: "Enrollment approved", enrollment: toJSON("Enrollment", enrollment) });
  })
);

// @route PUT /api/contact/enrollments/:id/reject (admin only)
router.put(
  "/enrollments/:id/reject",
  protect,
  asyncHandler(async (req, res) => {
    const enrollment = await updateById("Enrollment", req.params.id, { status: "cancelled" });
    if (!enrollment) {
      res.status(404);
      throw new Error("Enrollment not found");
    }
    res.json({ message: "Enrollment rejected", enrollment: toJSON("Enrollment", enrollment) });
  })
);

module.exports = router;
