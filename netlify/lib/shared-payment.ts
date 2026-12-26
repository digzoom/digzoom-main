import { createHmac, timingSafeEqual } from "node:crypto";

function accessSecret() {
  const secret = process.env.ORDER_ACCESS_SECRET || process.env.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("Order access is not configured");
  return secret;
}

// Domain-separated bearer token: the payment URL has no recipient access,
// and a paid order can only be delivered to its owner or this private token.
export function orderAccessToken(orderId: string) {
  return createHmac("sha256", accessSecret())
    .update(`digzoom-shared-delivery:v1:${orderId}`)
    .digest("hex");
}

export function validOrderAccessToken(orderId: string, candidate: string) {
  if (!/^[0-9a-f]{64}$/i.test(candidate)) return false;
  const expected = Buffer.from(orderAccessToken(orderId), "hex");
  return timingSafeEqual(expected, Buffer.from(candidate, "hex"));
}

/** New opt-in paid email link: domain separated and bound to the CURRENT receipt address. */
export function orderEmailAccessToken(orderId: string, email: string) {
  const secret = process.env.ORDER_ACCESS_SECRET;
  if (!secret) throw new Error("Email delivery access is not configured");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["digzoom-paid-email-delivery:v1", orderId, email]))
    .digest("hex");
}
export function validOrderEmailAccessToken(orderId: string, email: string, candidate: string) {
  if (!process.env.ORDER_ACCESS_SECRET || !/^[0-9a-f]{64}$/i.test(candidate)) return false;
  return timingSafeEqual(Buffer.from(orderEmailAccessToken(orderId, email), "hex"), Buffer.from(candidate, "hex"));
}

/** Scope the new bearer to an opt-in order with current confirmed payment evidence. */
export function canUseOrderEmailAccess(order: {
  status: string; paid_at?: string | null; customer_email?: string | null;
  payment_payload?: Record<string, unknown> | null;
}, orderId: string, token?: string) {
  return Boolean(token && order.customer_email && order.paid_at &&
    ["paid", "processing", "completed"].includes(order.status) &&
    order.payment_payload?.notification_outbox === "v1" &&
    ["paid", "no_payment_required"].includes(String(order.payment_payload?.payment_status)) &&
    validOrderEmailAccessToken(orderId, order.customer_email, token));
}
