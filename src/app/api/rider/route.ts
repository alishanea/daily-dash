import { route, body } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { read, tx, HttpError, audit } from "@/lib/db";
import { orderView } from "@/lib/orders";

export const GET = route(async () => {
  const u = await requireRole("rider");
  const db = read();
  const rider = db.riders.find((r) => r.userId === u.id);
  if (!rider) throw new HttpError(403, "Rider profile missing");
  // RID-02: only jobs assigned to this rider
  const mine = db.deliveries.filter((d) => d.riderId === rider.id && d.status !== "REASSIGNED");
  const jobs = mine
    .map((d) => {
      const o = db.orders.find((x) => x.id === d.orderId)!;
      return { delivery: d, order: orderView(db, o, { forRole: "rider" }), payout: o.priceSnapshot.riderPayable };
    })
    .sort((a, b) => b.delivery.assignedAt.localeCompare(a.delivery.assignedAt));
  const done = jobs.filter((j) => j.delivery.status === "DELIVERED");
  return {
    rider: { ...rider, name: u.name },
    active: jobs.filter((j) => !["DELIVERED", "DECLINED"].includes(j.delivery.status)),
    completed: done,
    earnings: {
      deliveries: done.length,
      total: Math.round(done.reduce((s, j) => s + j.payout, 0) * 100) / 100,
      codHeld: Math.round(done.filter((j) => j.order.paymentStatus === "COD_COLLECTED").reduce((s, j) => s + j.order.priceSnapshot.customerTotal, 0) * 100) / 100,
      settlements: db.settlements.filter((s) => s.partyType === "rider" && s.partyId === rider.id),
    },
  };
});

export const PATCH = route(async (req) => {
  const u = await requireRole("rider");
  const b = await body<{ availability: "online" | "offline" }>(req);
  return tx((db) => {
    const rider = db.riders.find((r) => r.userId === u.id);
    if (!rider) throw new HttpError(403, "Rider profile missing");
    rider.availability = b.availability === "online" ? "online" : "offline";
    audit(db, u.id, "rider.availability", "rider", rider.id, { availability: rider.availability });
    return { ok: true };
  });
});
