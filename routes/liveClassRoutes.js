const express = require("express");
const asyncHandler = require("express-async-handler");
const prisma = require("../config/prisma");
const { input, toJSON, isValidId, deleteById } = require("../utils/model");
const { protect } = require("../middleware/auth");
const { optionalStudentAuth } = require("../middleware/optionalStudentAuth");

const router = express.Router();
const classIncludes = {
  course: { select: { id: true, title: true, slug: true } },
};

const attachMentorAssignments = async (classes) => {
  if (!classes.length) return classes;
  const assignments = await prisma.$queryRaw`
    SELECT assignment."live_class_id", mentor."id", mentor."name"
    FROM "live_class_mentors" AS assignment
    JOIN "mentors" AS mentor ON mentor."id" = assignment."mentor_id"
    WHERE assignment."live_class_id" IN (${prisma.join(classes.map((item) => item.id))})
  `;
  const mentorsByClass = new Map(
    assignments.map((assignment) => [
      assignment.live_class_id,
      { _id: assignment.id, name: assignment.name },
    ])
  );
  return classes.map((item) => {
    const mentor = mentorsByClass.get(item.id);
    return {
      ...item,
      mentorId: mentor?._id ?? null,
      mentor: mentor ?? null,
      mentorName: mentor?.name ?? item.mentorName,
    };
  });
};

// @route GET /api/live-classes?courseId=... (public, optional student auth)
// The meeting link is only included if the requesting student has a
// confirmed enrollment for that class's course — everyone else sees the
// schedule (title, time, mentor) but not the link, same pattern as the
// module video access control.
router.get(
  "/",
  optionalStudentAuth,
  asyncHandler(async (req, res) => {
    const { courseId } = req.query;
    const where = { published: true };
    if (courseId) {
      if (!isValidId(courseId)) return res.json([]);
      where.courseId = String(courseId);
    }

    const classes = await prisma.liveClass.findMany({
      where,
      include: classIncludes,
      orderBy: { scheduledAt: "asc" },
    });
    const classesWithMentors = await attachMentorAssignments(classes);

    const enrolledCourseIds = req.student ? req.student.enrolledCourses.map((e) => e.courseId) : [];

    const now = new Date();
    const result = classesWithMentors.map((c) => {
      const unlocked = req.admin || enrolledCourseIds.includes(c.courseId);
      const endsAt = new Date(c.scheduledAt.getTime() + c.durationMinutes * 60000);
      const status = now < c.scheduledAt ? "upcoming" : now < endsAt ? "live" : "ended";
      const obj = toJSON("LiveClass", c);
      return {
        ...obj,
        meetingLink: unlocked ? obj.meetingLink : null,
        locked: !unlocked,
        status,
      };
    });

    res.json(result);
  })
);

// @route POST /api/live-classes (admin only)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const { mentorId, ...body } = req.body;
    let mentor = null;
    if (mentorId) {
      if (!isValidId(mentorId)) {
        res.status(400);
        throw new Error("Mentor is invalid");
      }
      mentor = await prisma.mentor.findUnique({ where: { id: mentorId } });
      if (!mentor) {
        res.status(400);
        throw new Error("Mentor not found");
      }
    }
    const data = input("LiveClass", {
      ...body,
      ...(mentor ? { mentorName: mentor.name } : {}),
    });
    const liveClass = await prisma.$transaction(async (tx) => {
      const created = await tx.liveClass.create({ data, include: classIncludes });
      if (mentor) {
        await tx.$executeRaw`
          INSERT INTO "live_class_mentors" ("live_class_id", "mentor_id")
          VALUES (${created.id}::uuid, ${mentor.id}::uuid)
        `;
      }
      return created;
    });
    res.status(201).json(toJSON("LiveClass", liveClass));
  })
);

// @route PUT /api/live-classes/:id (admin only)
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const { mentorId, ...body } = req.body;
    let mentor = null;
    if (mentorId) {
      if (!isValidId(mentorId)) {
        res.status(400);
        throw new Error("Mentor is invalid");
      }
      mentor = await prisma.mentor.findUnique({ where: { id: mentorId } });
      if (!mentor) {
        res.status(400);
        throw new Error("Mentor not found");
      }
      body.mentorName = mentor.name;
    } else if (mentorId === null || mentorId === "") {
      body.mentorName = "";
    }
    if (!isValidId(req.params.id)) {
      res.status(404);
      throw new Error("Live class not found");
    }
    const liveClass = await prisma.$transaction(async (tx) => {
      const current = await tx.liveClass.findUnique({
        where: { id: req.params.id },
        select: { id: true, scheduledAt: true },
      });
      if (!current) return null;
      const data = input("LiveClass", body, { partial: true });
      if (data.scheduledAt && data.scheduledAt.getTime() !== current.scheduledAt.getTime()) {
        data.reminderSent = false;
      }
      const updated = await tx.liveClass.update({
        where: { id: current.id },
        data,
        include: classIncludes,
      });
      if (updated && Object.prototype.hasOwnProperty.call(req.body, "mentorId")) {
        if (mentor) {
          await tx.$executeRaw`
            INSERT INTO "live_class_mentors" ("live_class_id", "mentor_id")
            VALUES (${updated.id}::uuid, ${mentor.id}::uuid)
            ON CONFLICT ("live_class_id") DO UPDATE SET "mentor_id" = EXCLUDED."mentor_id"
          `;
        } else {
          await tx.$executeRaw`DELETE FROM "live_class_mentors" WHERE "live_class_id" = ${updated.id}::uuid`;
        }
      }
      return updated ? tx.liveClass.findUnique({ where: { id: updated.id }, include: classIncludes }) : null;
    });
    if (!liveClass) {
      res.status(404);
      throw new Error("Live class not found");
    }
    res.json(toJSON("LiveClass", liveClass));
  })
);

// @route DELETE /api/live-classes/:id (admin only)
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    await deleteById("LiveClass", req.params.id);
    res.json({ message: "Live class removed" });
  })
);

module.exports = router;
