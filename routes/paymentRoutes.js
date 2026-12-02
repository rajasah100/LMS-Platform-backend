const express = require("express");
const asyncHandler = require("express-async-handler");
const crypto = require("crypto");
const prisma = require("../config/prisma");
const { toJSON, findById } = require("../utils/model");
const { sendMail } = require("../utils/mailer");
const { protect } = require("../middleware/auth");
const {
  ESEWA_PRODUCT_CODE, ESEWA_FORM_URL, ESEWA_STATUS_URL, signEsewaMessage,
} = require("../config/esewa");

const router = express.Router();

// Rewards the referring student with a one-time 15%-off coupon the first time
// their referral completes a paid enrollment. Fails silently — a broken
// referral reward should never block a real payment confirmation.
const grantReferralRewardIfEligible = async (studentId) => {
  try {
    const student = await findById("Student", studentId);
    if (!student?.referredBy || student.referralRewardsEarned > 0) return;

    const referrer = await prisma.student.findUnique({ where: { referralCode: student.referredBy } });
    if (!referrer) return;

    const rewardCode = `REF-${referrer.referralCode}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    await prisma.$transaction([
      prisma.coupon.create({ data: { code: rewardCode, discountType: "percent", discountValue: 15, maxUses: 1 } }),
      prisma.student.update({ where: { id: student.id }, data: { referralRewardsEarned: 1 } }),
    ]);

    await sendMail({
      to: referrer.email,
      subject: "You earned a referral reward! 🎉",
      html: `<p>Hi ${referrer.name},</p><p><b>${student.name}</b> just enrolled using your referral link! Here's a 15% off coupon for your next course: <b>${rewardCode}</b></p>`,
    });
  } catch (err) {
    console.error("Referral reward error:", err.message);
  }
};

// @route POST /api/payment/initiate (public)
// Body: { enrollmentId } -> returns the signed form fields the frontend
// auto-submits to eSewa's payment page. Any coupon discount is re-validated
// and applied here — never trust a client-computed price.
router.post(
  "/initiate",
  asyncHandler(async (req, res) => {
    const { enrollmentId } = req.body;
    const enrollment = await findById("Enrollment", enrollmentId, { include: { course: true } });
    if (!enrollment) {
      res.status(404);
      throw new Error("Enrollment not found");
    }

    const { course } = enrollment;
    if (!course) {
      res.status(404);
      throw new Error("Course for this enrollment no longer exists");
    }
    let amount = course.discountPrice || course.price;

    if (enrollment.couponCode) {
      const coupon = await prisma.coupon.findFirst({
        where: { code: enrollment.couponCode.toUpperCase().trim(), active: true },
      });
      if (
        coupon &&
        (!coupon.expiresAt || coupon.expiresAt > new Date()) &&
        (coupon.maxUses === 0 || coupon.usedCount < coupon.maxUses)
      ) {
        const discount = coupon.discountType === "percent" ? Math.round((amount * coupon.discountValue) / 100) : coupon.discountValue;
        amount = Math.max(0, amount - discount);
        await prisma.$transaction([
          prisma.enrollment.update({ where: { id: enrollment.id }, data: { discountApplied: discount } }),
          prisma.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } }),
        ]);
      }
    }

    // Hyphen-free id keeps the transaction uuid short for eSewa.
    const transactionUuid = `sw-${enrollment.id.replace(/-/g, "")}-${Date.now()}`;

    await prisma.payment.create({
      data: {
        enrollmentId: enrollment.id,
        courseId: course.id,
        amount,
        transactionUuid,
      },
    });

    // CLIENT_URL may list several origins (see server.js); redirect to the first.
    const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim().replace(/\/+$/, "");
    const signature = signEsewaMessage(amount, transactionUuid);

    res.json({
      esewaUrl: ESEWA_FORM_URL,
      fields: {
        amount: String(amount),
        tax_amount: "0",
        total_amount: String(amount),
        transaction_uuid: transactionUuid,
        product_code: ESEWA_PRODUCT_CODE,
        product_service_charge: "0",
        product_delivery_charge: "0",
        success_url: `${clientUrl}/payment/success`,
        failure_url: `${clientUrl}/payment/failure`,
        signed_field_names: "total_amount,transaction_uuid,product_code",
        signature,
      },
    });
  })
);

// @route GET /api/payment/verify?transaction_uuid=...&amount=... (public)
// Confirms the transaction with eSewa's status-check API and updates records.
router.get(
  "/verify",
  asyncHandler(async (req, res) => {
    const { transaction_uuid, amount } = req.query;
    if (!transaction_uuid || !amount) {
      res.status(400);
      throw new Error("transaction_uuid and amount are required");
    }

    const statusUrl = `${ESEWA_STATUS_URL}?product_code=${ESEWA_PRODUCT_CODE}&total_amount=${amount}&transaction_uuid=${transaction_uuid}`;
    const esewaRes = await fetch(statusUrl);
    const data = await esewaRes.json();

    const payment = await prisma.payment.findUnique({ where: { transactionUuid: String(transaction_uuid) } });
    if (payment) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: data.status === "COMPLETE" ? "completed" : "failed",
          providerRefId: data.ref_id || null,
        },
      });

      if (data.status === "COMPLETE") {
        // Payment succeeding does NOT grant course access on its own — the
        // enrollment stays "pending" until an admin explicitly approves it
        // from the dashboard, which is what unlocks the video lectures.
        const enrollment = await findById("Enrollment", payment.enrollmentId);
        if (enrollment?.studentId) {
          await grantReferralRewardIfEligible(enrollment.studentId);
        }
      }
    }

    res.json({ status: data.status, refId: data.ref_id, raw: data });
  })
);

// @route GET /api/payment (admin only) - list all payments
router.get(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const payments = await prisma.payment.findMany({
      include: { course: { select: { id: true, title: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json(toJSON("Payment", payments));
  })
);

module.exports = router;
