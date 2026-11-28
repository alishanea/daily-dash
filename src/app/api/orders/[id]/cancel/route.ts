import { route } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { tx, HttpError, audit } from "@/lib/db";
import { transition, CUSTOMER_CANCELLABLE } from "@/lib/orders";
import { adapterFor } from "@/lib/integrations/adapters";

export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireRole("customer");
  const b = (await req.json().catch(() => ({}))) as { reason?: string };
  return tx(async (db) => {
    const o = db.orders.find((x) => x.id === id && x.customerId === u.id);
    if (!o) throw new HttpError(404, "Order not found");
    if (!CUSTOMER_CANCELLABLE.includes(o.status)) throw new HttpError(409, "This order can no longer be cancelled online. Please contact support.");
    const integ = db.integrations.find((i) => i.merchantId === o.merchantId);
    if (o.externalOrderId && integ) {
      try {
        await adapterFor(db, integ).requestCancellation(o.externalOrderId, "Customer cancelled");
      } catch {
        audit(db, "system", "integration.cancel_failed", "order", o.id); // admin reconciles
      }
    }
    o.cancelReason = (typeof b.reason === "string" && b.reason ? b.reason : "Cancelled by customer").slice(0, 200);
    transition(db, o, "CANCELLED", u.id, "customer", o.cancelReason);
    audit(db, u.id, "order.cancel", "order", o.id);
    return { ok: true };
  });
});
