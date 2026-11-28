import { route, body } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { tx, HttpError, audit, nowIso } from "@/lib/db";
import { transition } from "@/lib/orders";

type Action = "accept" | "decline" | "arrived" | "pickup" | "out" | "complete" | "exception";

// RID-04..09: every change is timestamped and attributable (status events + audit log)
export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireRole("rider");
  const b = await body<{ action: Action; otp?: string; note?: string }>(req);
  return tx((db) => {
    const rider = db.riders.find((r) => r.userId === u.id);
    const d = db.deliveries.find((x) => x.id === id);
    if (!rider || !d || d.riderId !== rider.id || d.status === "REASSIGNED") throw new HttpError(404, "Delivery not found");
    const o = db.orders.find((x) => x.id === d.orderId)!;
    const t = nowIso();
    switch (b.action) {
      case "accept":
        if (d.status !== "ASSIGNED") throw new HttpError(409, "Already responded");
        d.status = "ACCEPTED";
        break;
      case "decline":
        if (d.status !== "ASSIGNED") throw new HttpError(409, "Can only decline a new assignment");
        d.status = "DECLINED";
        d.note = (b.note || "Declined").slice(0, 200);
        if (o.status === "RIDER_ASSIGNED") transition(db, o, "READY_FOR_PICKUP", u.id, "rider", "Rider declined — needs reassignment");
        break;
      case "arrived":
        if (!["ASSIGNED", "ACCEPTED"].includes(d.status)) throw new HttpError(409, "Invalid step");
        d.status = "ARRIVED_PICKUP";
        d.arrivedPickupAt = t;
        break;
      case "pickup":
        if (!["READY_FOR_PICKUP", "RIDER_ASSIGNED"].includes(o.status)) throw new HttpError(409, "Order is not ready for pickup yet");
        transition(db, o, "PICKED_UP", u.id, "rider");
        d.status = "PICKED_UP";
        d.pickedUpAt = t;
        break;
      case "out":
        transition(db, o, "OUT_FOR_DELIVERY", u.id, "rider");
        d.status = "OUT_FOR_DELIVERY";
        break;
      case "complete":
        // RID-07: customer OTP required
        if (!b.otp || b.otp.trim() !== o.deliveryOtp) {
          audit(db, u.id, "delivery.otp_failed", "delivery", d.id);
          throw new HttpError(400, "Incorrect delivery OTP — ask the customer for the 4-digit code");
        }
        if (o.status === "PICKED_UP") transition(db, o, "OUT_FOR_DELIVERY", u.id, "rider");
        transition(db, o, "DELIVERED", u.id, "rider", "OTP verified");
        d.status = "DELIVERED";
        d.deliveredAt = t;
        d.otpVerified = true;
        break;
      case "exception":
        transition(db, o, "DELIVERY_EXCEPTION", u.id, "rider", (b.note || "Delivery problem").slice(0, 200));
        d.status = "EXCEPTION";
        d.note = b.note?.slice(0, 200);
        break;
      default:
        throw new HttpError(400, "Unknown action");
    }
    audit(db, u.id, `rider.${b.action}`, "delivery", d.id, { orderId: o.id });
    return { ok: true };
  });
});
