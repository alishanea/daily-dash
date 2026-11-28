import { route, body } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { tx, HttpError, audit } from "@/lib/db";
import { transition, activeDelivery } from "@/lib/orders";

// MER-03/04: accept/reject with reason, preparing, ready. Also serves as ERP fallback queue (MER-09).
export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireRole("merchant_operator", "merchant_manager");
  const b = await body<{ action: "accept" | "reject" | "preparing" | "ready" | "cancel_ack"; reason?: string }>(req);
  return tx((db) => {
    const o = db.orders.find((x) => x.id === id && x.merchantId === u.merchantId);
    if (!o) throw new HttpError(404, "Order not found");
    const actor = u.id;
    switch (b.action) {
      case "accept":
        transition(db, o, "CONFIRMED", actor, "merchant", "Accepted by merchant");
        break;
      case "reject": {
        const reason = (b.reason || "").trim();
        if (!reason) throw new HttpError(400, "A rejection reason is required");
        o.rejectReason = reason.slice(0, 200);
        transition(db, o, "REJECTED", actor, "merchant", reason);
        break;
      }
      case "preparing":
        transition(db, o, "PREPARING", actor, "merchant");
        break;
      case "ready":
        transition(db, o, "READY_FOR_PICKUP", actor, "merchant");
        if (activeDelivery(db, o.id)) transition(db, o, "RIDER_ASSIGNED", "system", "system", "Rider pre-assigned");
        break;
      case "cancel_ack":
        if (o.status !== "CANCEL_REQUESTED") throw new HttpError(409, "No cancellation pending");
        transition(db, o, "CANCELLED", actor, "merchant", "Merchant confirmed cancellation");
        break;
      default:
        throw new HttpError(400, "Unknown action");
    }
    audit(db, actor, `merchant.order.${b.action}`, "order", o.id);
    return { ok: true, status: o.status };
  });
});
