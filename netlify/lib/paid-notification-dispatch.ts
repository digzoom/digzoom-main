import { getSupabaseAdmin } from "./supabase-admin";
import { buildOrderEmail } from "./order-confirmation";
import { orderEmailAccessToken } from "./shared-payment";
import { enabled, processNotification, type Job, type Mail } from "./paid-notification-worker";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));
}
function deliveryOrigin() {
  const url = new URL(process.env.DIGZOOM_ORDER_DELIVERY_ORIGIN || "");
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    throw new Error("Invalid configured delivery origin");
  return url.origin;
}

export async function dispatchPaidNotifications() {
  // Disabled by default. No DB claim (let alone an external call) without both switches.
  if (!enabled(process.env)) return;
  if (!process.env.RESEND_API_KEY || !process.env.ORDER_ACCESS_SECRET) return;
  const origin = deliveryOrigin();
  const db: any = getSupabaseAdmin();
  const { data: jobs, error } = await db.rpc("digzoom_claim_paid_notifications", { batch_size: 3 });
  if (error) throw new Error("Notification claim failed");
  await Promise.all(((jobs || []) as Job[]).map(async job => {
    const update = async (values: Record<string, unknown>) => {
      const { data, error } = await db.from("digzoom_paid_notification_outbox").update(values)
        .eq("order_id", job.order_id).eq("recipient_role", job.recipient_role)
        .eq("state", "sending").eq("lease_token", job.lease_token)
        .gt("lease_until", new Date().toISOString()).select("order_id").maybeSingle();
      if (error) throw new Error("Notification state update failed");
      return Boolean(data);
    };
    try {
      await processNotification(job, {
        now: Date.now,
        readOrder: async () => {
          const { data, error } = await db.from("orders")
            .select("id,status,paid_at,payment_method,customer_email,payment_payload,total_amount,customer_name,customer_phone")
            .eq("id", job.order_id).maybeSingle();
          if (error) throw new Error("Notification order read failed");
          return data;
        },
        build: async (job, order): Promise<Mail> => {
          if (job.recipient_role === "owner") {
            const { data, error } = await db.from("order_items").select("product_title,quantity").eq("order_id",job.order_id).order("id");
            if (error) throw new Error("Notification items read failed");
            return buildOrderEmail(order, (data || []));
          }
          const url = new URL("/thank-you", origin);
          url.searchParams.set("order_id", order.id);
          url.hash = new URLSearchParams({ delivery_token: orderEmailAccessToken(order.id, order.customer_email) }).toString();
          return {
            from: process.env.ORDER_FROM_EMAIL || process.env.CONTACT_FROM_EMAIL || "DigZoom <contact@digzoom.com>",
            to: [order.customer_email],
            subject: `تم دفع طلبك لدى DigZoom — ${order.id}`,
            html: `<p>تم تأكيد دفع طلبك ${escapeHtml(order.id)}.</p><p>للاطلاع على المنتجات واستلامها افتح رابطك الخاص:</p><p><a href="${escapeHtml(url.toString())}">عرض الطلب واستلامه</a></p><p>احتفظ بالرابط لنفسك، ولا ترسله لأي شخص. إذا لم تطلب هذا المنتج تواصل معنا عبر الموقع.</p><p>Your payment is confirmed. Use your private link to access your order; please do not share it.</p>`,
          };
        },
        pin: (_job, hash) => update({ payload_hash: hash }),
        send: async (payload, key) => {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST", signal: AbortSignal.timeout(10_000),
            headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
            body: JSON.stringify(payload),
          });
          const body = response.ok ? await response.json().catch(() => null) : null;
          return { status: response.status, id: typeof body?.id === "string" && body.id ? body.id : undefined };
        },
        finish: (_job, result) => update({ ...result, lease_token: null, lease_until: null }),
      });
    } catch {
      // The lease expires; a later claim can recover. Never log PII or bearer URLs.
      console.error("[paid-notification] job state unavailable");
    }
  }));
}
