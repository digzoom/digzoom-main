import { createHash } from "node:crypto";

export type Job = {
  order_id: string; recipient_role: "owner" | "customer"; customer_email: string | null;
  checkout_session_id: string; attempts: number; created_at: string; lease_token: string;
  lease_until: string; payload_hash: string | null;
};
export type PaidOrder = {
  id: string; status: string; paid_at: string | null; payment_method: string;
  customer_email: string; payment_payload: Record<string, unknown> | null;
};
export type Mail = { from: string; to: string[]; subject: string; html: string };
type Outcome = { state: "accepted" | "retry" | "blocked"; last_reason: string; provider_id?: string; next_attempt_at?: string };
export interface NotificationDeps {
  now(): number;
  readOrder(job: Job): Promise<PaidOrder | null>;
  build(job: Job, order: PaidOrder): Promise<Mail>;
  pin(job: Job, hash: string): Promise<boolean>;
  send(payload: Mail, key: string): Promise<{ status: number; id?: string }>;
  finish(job: Job, result: Outcome): Promise<boolean>;
}
export function enabled(env: Record<string, string | undefined>) {
  return env.DIGZOOM_ORDER_OUTBOX_ENABLED === "true" && env.DIGZOOM_ORDER_OUTBOX_SEND_ENABLED === "true";
}
function eligible(job: Job, order: PaidOrder | null): order is PaidOrder {
  return !!order && order.id === job.order_id && !!order.paid_at &&
    ["paid","processing","completed"].includes(order.status) && order.payment_method === "stripe" &&
    order.payment_payload?.notification_outbox === "v1" &&
    order.payment_payload?.checkout_session_id === job.checkout_session_id &&
    ["paid","no_payment_required"].includes(String(order.payment_payload?.payment_status)) &&
    (job.recipient_role === "owner" || (!!job.customer_email && order.customer_email === job.customer_email));
}
export function keyFor(job: Job) {
  return job.recipient_role === "owner" ? `digzoom-paid-order-${job.order_id}` : `digzoom-recipient-outbox-v1-${job.order_id}`;
}
export async function processNotification(job: Job, deps: NotificationDeps) {
  const block = (reason: string) => deps.finish(job, { state: "blocked", last_reason: reason });
  const retry = (reason: string) => {
    const next = deps.now() + 60_000 * Math.pow(2, Math.max(0, job.attempts - 1));
    if (job.attempts >= 4 || next >= Date.parse(job.created_at) + 2 * 60 * 60_000) return block(reason);
    return deps.finish(job, { state: "retry", last_reason: reason, next_attempt_at: new Date(next).toISOString() });
  };
  if (deps.now() >= Date.parse(job.lease_until) || deps.now() >= Date.parse(job.created_at) + 2 * 60 * 60_000) return false;
  try {
    const order = await deps.readOrder(job);
    if (!eligible(job, order)) return await block("order_or_recipient_changed");
    const mail = await deps.build(job, order);
    if (mail.to.length !== 1 || !mail.to[0] || (job.recipient_role === "customer" && mail.to[0] !== job.customer_email)) {
      return await block("recipient_mismatch");
    }
    const hash = createHash("sha256").update(JSON.stringify(mail)).digest("hex");
    if (job.payload_hash && job.payload_hash !== hash) return await block("payload_changed");
    if (!await deps.pin(job, hash)) return false;
    // Re-read after the claim and payload pin. A later refund also revokes the link itself.
    const current = await deps.readOrder(job);
    if (!eligible(job, current)) return await block("order_or_recipient_changed");
    if (deps.now() + 15_000 >= Date.parse(job.lease_until)) return await retry("lease_too_short");
    const result = await deps.send(mail, keyFor(job));
    if (result.status >= 200 && result.status < 300 && result.id) {
      return await deps.finish(job, { state: "accepted", last_reason: "provider_accepted", provider_id: result.id });
    }
    if (result.status === 408 || result.status === 429 || result.status >= 500 ||
        (result.status >= 200 && result.status < 300)) return await retry("provider_transient_or_ambiguous");
    return await block("provider_rejected");
  } catch {
    // Never record raw URLs, addresses, content, secret keys or provider response bodies.
    return await retry("transport_or_storage_error");
  }
}
