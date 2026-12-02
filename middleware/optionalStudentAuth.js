const jwt = require("jsonwebtoken");
const { findById } = require("../utils/model");

// Does NOT reject the request if there's no token or it's invalid — it just
// leaves req.student/req.admin undefined, so public routes can still respond
// to guests while giving logged-in students extra access (e.g. unlocked
// course videos) and admins full visibility for management purposes.
const optionalStudentAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer")) {
    try {
      const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
      if (decoded.type === "mentor") return next();
      const student = await findById("Student", decoded.id, { include: { enrolledCourses: true } });
      if (student) {
        req.student = student;
      } else {
        const admin = await findById("Admin", decoded.id);
        if (admin) req.admin = admin;
      }
    } catch {
      // invalid/expired token — proceed as a guest
    }
  }
  next();
};

module.exports = { optionalStudentAuth };
