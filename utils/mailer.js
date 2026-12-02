const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT) || 587,
  secure: Number(process.env.MAIL_PORT) === 465,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

const sendMail = async ({ to, subject, html, replyTo, bcc }) => {
  return transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    bcc,
    subject,
    html,
    replyTo,
  });

};

module.exports = { sendMail };
