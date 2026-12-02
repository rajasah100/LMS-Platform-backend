const { Prisma } = require("@prisma/client");

const notFound = (req, res, next) => {
  res.status(404);
  next(new Error(`Route not found - ${req.originalUrl}`));
};

// Turns validation/Prisma errors caused by bad input into readable 400s
// instead of generic 500s.
const describeDbError = (err) => {
  if (err.name === "ValidationError") {
    return { status: 400, message: err.message };
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P2022":
        return {
          status: 503,
          message: "Database schema and generated Prisma Client are out of sync. Run pending migrations and regenerate Prisma Client, then restart the backend.",
        };
      case "P2002": {
        const field = [].concat(err.meta?.target || "value").join(", ");
        return { status: 400, message: `A record with this ${field} already exists` };
      }
      case "P2003":
        return { status: 400, message: "Referenced record does not exist or is still in use" };
      case "P2025":
        return { status: 404, message: "Record not found" };
      case "P2000": // value too long
      case "P2007": // data validation error
      case "P2023": // malformed id or other column value
        return { status: 400, message: "Invalid value in request" };
    }
  }
  if (err instanceof Prisma.PrismaClientValidationError) {
    return { status: 400, message: "Invalid value in request" };
  }
  return null;
};

const errorHandler = (err, req, res, next) => {
  const dbError = describeDbError(err);
  const statusCode = dbError ? dbError.status : res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  res.status(statusCode).json({
    message: dbError ? dbError.message : err.message,
    stack: process.env.NODE_ENV === "production" ? undefined : err.stack,
  });
};

module.exports = { notFound, errorHandler };
