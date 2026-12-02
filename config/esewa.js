const crypto = require("crypto");

// eSewa ePay v2 integration.
// Sandbox credentials below are eSewa's official public test values —
// safe to ship for development. Replace with your real merchant code
// and secret key (from the eSewa merchant portal) before going live.
const ESEWA_PRODUCT_CODE = process.env.ESEWA_PRODUCT_CODE || "EPAYTEST";
const ESEWA_SECRET_KEY = process.env.ESEWA_SECRET_KEY || "8gBm/:&EnhH.1/q";
const ESEWA_FORM_URL = process.env.ESEWA_FORM_URL || "https://rc-epay.esewa.com.np/api/epay/main/v2/form";
const ESEWA_STATUS_URL = process.env.ESEWA_STATUS_URL || "https://rc.esewa.com.np/api/epay/transaction/status/";

const signEsewaMessage = (totalAmount, transactionUuid) => {
  const message = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${ESEWA_PRODUCT_CODE}`;
  return crypto.createHmac("sha256", ESEWA_SECRET_KEY).update(message).digest("base64");
};

module.exports = {
  ESEWA_PRODUCT_CODE,
  ESEWA_SECRET_KEY,
  ESEWA_FORM_URL,
  ESEWA_STATUS_URL,
  signEsewaMessage,
};
