const cron = require("node-cron");
const prisma = require("../config/prisma");
const { sendMail } = require("./mailer");

// Every 5 minutes, look for classes starting in the next 25-35 minute window
// that haven't had a reminder sent yet, and email everyone enrolled in that
// course. The 10-minute window (rather than an exact minute match) means the
// job still catches classes even if the process was briefly down.
const startLiveClassReminders = () => {
  cron.schedule("*/5 * * * *", async () => {
    try {
      const now = new Date();
      const windowStart = new Date(now.getTime() + 25 * 60000);
      const windowEnd = new Date(now.getTime() + 35 * 60000);

      const upcoming = await prisma.liveClass.findMany({
        where: {
          scheduledAt: { gte: windowStart, lte: windowEnd },
          reminderSent: false,
          published: true,
        },
        include: { course: { select: { id: true, title: true } } },
      });

      for (const liveClass of upcoming) {
        const students = await prisma.student.findMany({
          where: { enrolledCourses: { some: { courseId: liveClass.courseId } } },
          select: { email: true, name: true },
        });
        if (students.length > 0) {
          await sendMail({
            to: process.env.MAIL_FROM,
            bcc: students.map((s) => s.email),
            subject: `Starting soon: ${liveClass.title}`,
            html: `
              <p>Hi there,</p>
              <p>Your live class <b>${liveClass.title}</b> for <b>${liveClass.course.title}</b> starts in about 30 minutes.</p>
              <p><a href="${liveClass.meetingLink}">Join here</a> (${liveClass.platform})</p>
              <p>— Team AchieverPath</p>
            `,
          });
        }
        await prisma.liveClass.update({ where: { id: liveClass.id }, data: { reminderSent: true } });
      }
    } catch (err) {
      console.error("Live class reminder job error:", err.message);
    }
  });
};

module.exports = { startLiveClassReminders };
