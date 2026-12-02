const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, isValidId } = require("../utils/model");
const { protectMentor } = require("../middleware/mentorAuth");

const router = express.Router();

const classIncludes = { course: { select: { id: true, title: true, slug: true } } };
const editableFields = ["title", "description", "platform", "meetingLink", "scheduledAt", "durationMinutes"];

router.use(protectMentor);

router.get(
  "/live-classes",
  asyncHandler(async (req, res) => {
    const assignments = await prisma.$queryRaw`
      SELECT "live_class_id" FROM "live_class_mentors"
      WHERE "mentor_id" = ${req.mentor.id}::uuid
    `;
    const classes = await prisma.liveClass.findMany({
      where: { id: { in: assignments.map((assignment) => assignment.live_class_id) } },
      include: classIncludes,
      orderBy: { scheduledAt: "asc" },
    });
    const now = new Date();
    const result = toJSON("LiveClass", classes).map((liveClass) => {
      const start = new Date(liveClass.scheduledAt);
      const end = new Date(start.getTime() + (liveClass.durationMinutes || 60) * 60000);
      return {
        ...liveClass,
        status: now < start ? "upcoming" : now < end ? "live" : "ended",
      };
    });
    res.json(result);
  })
);

router.post(
  "/live-classes",
  asyncHandler(async (req, res) => {
    const data = input("LiveClass", { ...req.body, mentorName: req.mentor.name });
    const course = await prisma.course.findFirst({
      where: { id: data.courseId, published: true },
      select: { id: true },
    });
    if (!course) {
      res.status(400);
      throw new Error("Choose a published course");
    }
    const liveClass = await prisma.$transaction(async (tx) => {
      const created = await tx.liveClass.create({ data, include: classIncludes });
      await tx.$executeRaw`
        INSERT INTO "live_class_mentors" ("live_class_id", "mentor_id")
        VALUES (${created.id}::uuid, ${req.mentor.id}::uuid)
      `;
      return created;
    });
    res.status(201).json(toJSON("LiveClass", liveClass));
  })
);

router.put(
  "/live-classes/:id",
  asyncHandler(async (req, res) => {
    if (!isValidId(req.params.id)) {
      res.status(404);
      throw new Error("Live class not found");
    }

    const current = await prisma.$queryRaw`
      SELECT live_class."id", live_class."scheduled_at"
      FROM "live_classes" AS live_class
      JOIN "live_class_mentors" AS assignment ON assignment."live_class_id" = live_class."id"
      WHERE live_class."id" = ${req.params.id}::uuid AND assignment."mentor_id" = ${req.mentor.id}::uuid
      LIMIT 1
    `;
    if (!current.length) {
      res.status(404);
      throw new Error("Live class not found");
    }

    const editable = Object.fromEntries(
      editableFields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]])
    );
    const data = input("LiveClass", editable, { partial: true });
    if (data.scheduledAt && data.scheduledAt.getTime() !== current[0].scheduled_at.getTime()) {
      data.reminderSent = false;
    }

    const liveClass = await prisma.liveClass.update({
      where: { id: current[0].id },
      data,
      include: classIncludes,
    });
    res.json(toJSON("LiveClass", liveClass));
  })
);

router.delete(
  "/live-classes/:id",
  asyncHandler(async (req, res) => {
    if (!isValidId(req.params.id)) {
      res.status(404);
      throw new Error("Live class not found");
    }
    const deleted = await prisma.$transaction(async (tx) => {
      const ownership = await tx.$queryRaw`
        SELECT "live_class_id" FROM "live_class_mentors"
        WHERE "live_class_id" = ${req.params.id}::uuid AND "mentor_id" = ${req.mentor.id}::uuid
        FOR UPDATE
      `;
      if (!ownership.length) return 0;
      const result = await tx.liveClass.deleteMany({ where: { id: req.params.id } });
      return result.count;
    });
    if (!deleted) {
      res.status(404);
      throw new Error("Live class not found");
    }
    res.json({ message: "Live class removed" });
  })
);

module.exports = router;
