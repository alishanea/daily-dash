import { route } from "@/lib/api";
import { requireRole, isMerchantRole } from "@/lib/auth";
import { read, HttpError } from "@/lib/db";
import { orderView, activeDelivery } from "@/lib/orders";

export const GET = route<{ id: string }>(async (_req, { id }) => {
  const u = await requireRole();
  const db = read();
  const o = db.orders.find((x) => x.id === id);
  if (!o) throw new HttpError(404, "Order not found");
  const rider = db.riders.find((r) => r.userId === u.id);
  const allowed =
    u.role === "admin" ||
    (u.role === "customer" && o.customerId === u.id) ||
    (isMerchantRole(u.role) && u.merchantId === o.merchantId) ||
    (u.role === "rider" && !!rider && activeDelivery(db, o.id)?.riderId === rider.id);
  if (!allowed) throw new HttpError(404, "Order not found"); // do not reveal existence to unauthorized roles
  return { order: orderView(db, o, { forRole: u.role }), support: db.supportContact };
});
