import { route, body, str, num } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { tx, audit, HttpError, uid, nowIso, resetDb } from "@/lib/db";
import { orderView, transition, activeDelivery, TERMINAL } from "@/lib/orders";
import { isMerchantOpen } from "@/lib/pricing";
import { runWorkerTick, syncCatalogue, retryEvent, importCsv } from "@/lib/integrations/service";
import type { DB, Role } from "@/lib/types";

const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = (a: number[]) => r2(a.reduce((x, y) => x + y, 0));

function metrics(db: DB) {
  const orders = db.orders;
  const delivered = orders.filter((o) => ["DELIVERED", "CLOSED"].includes(o.status));
  const firstEvent = (id: string, s: string) => db.statusEvents.find((e) => e.orderId === id && e.toStatus === s)?.timestamp;
  const mins = (a?: string, b?: string) => (a && b ? (new Date(b).getTime() - new Date(a).getTime()) / 60_000 : null);
  const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return r2(s[Math.floor(s.length / 2)]); };
  const accept = orders.map((o) => mins(o.createdAt, firstEvent(o.id, "CONFIRMED"))).filter((x): x is number => x != null);
  const deliveryTime = delivered.map((o) => mins(o.createdAt, firstEvent(o.id, "DELIVERED"))).filter((x): x is number => x != null);
  const byStatus: Record<string, number> = {};
  orders.forEach((o) => (byStatus[o.status] = (byStatus[o.status] ?? 0) + 1));
  const customers = new Map<string, number>();
  delivered.forEach((o) => customers.set(o.customerId, (customers.get(o.customerId) ?? 0) + 1));
  const contribution = sum(delivered.map((o) => o.priceSnapshot.platformGrossRevenue - o.priceSnapshot.riderPayable - o.priceSnapshot.paymentGatewayFee));
  return {
    byStatus,
    totalOrders: orders.length,
    gmv: sum(delivered.map((o) => o.priceSnapshot.itemSubtotal - o.priceSnapshot.itemDiscount)),
    platformFees: sum(delivered.map((o) => o.priceSnapshot.platformFee)),
    deliveryFees: sum(delivered.map((o) => o.priceSnapshot.deliveryFee)),
    surge: sum(delivered.map((o) => o.priceSnapshot.surgeFee)),
    commission: sum(delivered.map((o) => o.priceSnapshot.merchantCommission)),
    refundsPending: orders.filter((o) => o.paymentStatus === "REFUND_PENDING").length,
    contributionPerOrder: delivered.length ? r2(contribution / delivered.length) : 0,
    avgOrderValue: delivered.length ? r2(sum(delivered.map((o) => o.priceSnapshot.customerTotal)) / delivered.length) : 0,
    medianAcceptMin: median(accept),
    medianDeliveryMin: median(deliveryTime),
    cancellations: orders.filter((o) => ["CANCELLED", "REJECTED", "EXPIRED"].includes(o.status)).length,
    exceptions: orders.filter((o) => o.status === "DELIVERY_EXCEPTION").length,
    customers: customers.size,
    repeatCustomers: [...customers.values()].filter((n) => n > 1).length,
    transmissionFailures: db.integrationEvents.filter((e) => e.eventType === "order.create" && e.status === "dead_letter").length,
    needsAttention: orders.filter((o) => o.integrationState === "failed" || o.status === "DELIVERY_EXCEPTION" || o.status === "CANCEL_REQUESTED" ||
      (o.status === "PENDING_MERCHANT" && (Date.now() - new Date(o.createdAt).getTime()) / 60_000 > (db.merchants.find((m) => m.id === o.merchantId)?.responseWindowMin ?? 5))).map((o) => o.id),
  };
}

export const GET = route(async () => {
  await requireRole("admin");
  return tx(async (db) => {
    await runWorkerTick(db);
    return {
      metrics: metrics(db),
      orders: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 300).map((o) => orderView(db, o, { forRole: "admin" })),
      merchants: db.merchants.map((m) => ({ ...m, ...isMerchantOpen(m) })),
      zones: db.zones,
      pricing: db.pricing,
      riders: db.riders.map((r) => {
        const u = db.users.find((x) => x.id === r.userId)!;
        const active = db.deliveries.filter((d) => d.riderId === r.id && !["DELIVERED", "REASSIGNED", "DECLINED"].includes(d.status)).length;
        const done = db.deliveries.filter((d) => d.riderId === r.id && d.status === "DELIVERED");
        return { ...r, name: u.name, phone: u.phone, status: u.status, activeJobs: active, completed: done.length };
      }),
      users: db.users.map((u) => ({ id: u.id, name: u.name, phone: u.phone, role: u.role, status: u.status, merchantId: u.merchantId })),
      integrations: db.integrations,
      integrationEvents: [...db.integrationEvents].reverse().slice(0, 200),
      products: db.products.map((p) => ({ ...p, inventory: db.inventory.find((i) => i.productId === p.id) })),
      productReports: db.productReports,
      settlements: [...db.settlements].reverse(),
      auditLogs: [...db.auditLogs].reverse().slice(0, 200),
      support: db.supportContact,
    };
  });
});

type Body = Record<string, unknown> & { action: string };

export const POST = route(async (req) => {
  const admin = await requireRole("admin");
  const b = await body<Body>(req);
  const a = admin.id;
  if (b.action === "resetDemo") {
    if (process.env.NODE_ENV === "production") throw new HttpError(403, "Disabled in production");
    resetDb();
    return { ok: true };
  }
  return tx(async (db) => {
    const order = () => {
      const o = db.orders.find((x) => x.id === b.orderId);
      if (!o) throw new HttpError(404, "Order not found");
      return o;
    };
    const reason = () => str(b.reason, "reason", 200);

    switch (b.action) {
      // ---- Dispatch (ADM-03) ----
      case "assignRider": {
        const o = order();
        const rider = db.riders.find((r) => r.id === b.riderId);
        if (!rider) throw new HttpError(404, "Rider not found");
        if (TERMINAL.includes(o.status) || ["PICKED_UP", "OUT_FOR_DELIVERY"].includes(o.status)) throw new HttpError(409, `Cannot assign while ${o.status}`);
        if (["PENDING_VALIDATION", "PENDING_MERCHANT"].includes(o.status)) throw new HttpError(409, "Wait for merchant acceptance before assigning");
        const prev = activeDelivery(db, o.id);
        if (prev) {
          prev.status = "REASSIGNED";
          prev.note = typeof b.reason === "string" ? b.reason : "Reassigned by admin";
        }
        db.deliveries.push({ id: uid("dl"), orderId: o.id, riderId: rider.id, status: "ASSIGNED", assignedAt: nowIso(), otpVerified: false });
        if (o.status === "READY_FOR_PICKUP") transition(db, o, "RIDER_ASSIGNED", a, "admin", `Assigned ${rider.id}`);
        else if (o.status === "DELIVERY_EXCEPTION") transition(db, o, "RIDER_ASSIGNED", a, "admin", `Reassigned to ${rider.id}`);
        else db.statusEvents.push({ id: uid("ev"), orderId: o.id, fromStatus: o.status, toStatus: o.status, actorId: a, source: "admin", timestamp: nowIso(), note: `Rider ${rider.id} pre-assigned` });
        audit(db, a, prev ? "dispatch.reassign" : "dispatch.assign", "order", o.id, { riderId: rider.id, previous: prev?.riderId });
        return { ok: true };
      }
      case "unassignRider": {
        const o = order();
        const d = activeDelivery(db, o.id);
        if (!d) throw new HttpError(409, "No active rider");
        if (["PICKED_UP", "OUT_FOR_DELIVERY"].includes(o.status)) throw new HttpError(409, "Rider already has the order — use exception flow");
        d.status = "REASSIGNED";
        d.note = reason();
        if (o.status === "RIDER_ASSIGNED") transition(db, o, "READY_FOR_PICKUP", a, "admin", d.note);
        audit(db, a, "dispatch.unassign", "order", o.id, { reason: d.note });
        return { ok: true };
      }
      // ---- Order operations ----
      case "setStatus": {
        const o = order();
        const to = str(b.to, "to") as DB["orders"][number]["status"];
        transition(db, o, to, a, "admin", reason());
        if (to === "REJECTED") o.rejectReason = String(b.reason);
        if (to === "CANCELLED") o.cancelReason = String(b.reason);
        audit(db, a, "order.override_status", "order", o.id, { to, reason: b.reason });
        return { ok: true };
      }
      case "refund": {
        // ADM-08: approved refund/adjustment with reason + audit trail
        const o = order();
        const pay = db.payments.find((p) => p.orderId === o.id);
        if (!pay) throw new HttpError(404, "Payment not found");
        const amount = num(b.amount, "amount", 0, o.priceSnapshot.customerTotal);
        pay.status = pay.method === "ONLINE" ? "REFUND_PENDING" : "REFUNDED";
        pay.refundReference = `ADJ-${Date.now()}`;
        pay.updatedAt = nowIso();
        o.paymentStatus = pay.status;
        audit(db, a, "payment.refund", "order", o.id, { amount, reason: reason(), method: pay.method });
        return { ok: true };
      }
      case "markRefunded": {
        const o = order();
        const pay = db.payments.find((p) => p.orderId === o.id)!;
        pay.status = "REFUNDED";
        o.paymentStatus = "REFUNDED";
        audit(db, a, "payment.refunded", "order", o.id, { reference: b.reference });
        return { ok: true };
      }
      // ---- Pricing (ADM-04) — no deploy needed ----
      case "updatePricing": {
        const p = b.pricing as Partial<DB["pricing"]>;
        const cfg = db.pricing;
        if (p.slabs) {
          if (!Array.isArray(p.slabs) || !p.slabs.length) throw new HttpError(400, "At least one slab required");
          cfg.slabs = p.slabs.map((s) => ({ minKm: num(s.minKm, "minKm", 0, 100), maxKm: num(s.maxKm, "maxKm", 0, 100), fee: num(s.fee, "fee", 0, 1000) })).sort((x, y) => x.minKm - y.minKm);
        }
        for (const k of ["maxDistanceKm", "platformFee", "surgeCap", "riderBasePayout", "riderPerKm", "gatewayFeePct", "roadDistanceFactor"] as const) {
          if (p[k] != null) cfg[k] = num(p[k], k, 0, 1000);
        }
        if (p.surgeLevels) cfg.surgeLevels = p.surgeLevels.map((x) => num(x, "surge level", 0, 1000));
        if (p.activeSurge != null) {
          const s = num(p.activeSurge, "activeSurge", 0, 1000);
          if (s > cfg.surgeCap) throw new HttpError(400, `Surge cannot exceed cap ₹${cfg.surgeCap}`);
          cfg.activeSurge = s;
        }
        cfg.updatedAt = nowIso();
        audit(db, a, "pricing.update", "pricing", "global", p as Record<string, unknown>);
        return { ok: true };
      }
      // ---- Merchants / zones / products (ADM-02, ADM-05) ----
      case "updateMerchant": {
        const m = db.merchants.find((x) => x.id === b.merchantId);
        if (!m) throw new HttpError(404, "Merchant not found");
        const p = b.patch as Partial<DB["merchants"][number]>;
        if (p.pausedByAdmin != null) m.pausedByAdmin = !!p.pausedByAdmin;
        if (p.minOrderValue != null) m.minOrderValue = num(p.minOrderValue, "minOrderValue", 0, 10000);
        if (p.commissionRatePct != null) m.commissionRatePct = num(p.commissionRatePct, "commission", 0, 50);
        if (p.responseWindowMin != null) m.responseWindowMin = num(p.responseWindowMin, "response window", 1, 120);
        if (p.stockBufferQty != null) m.stockBufferQty = num(p.stockBufferQty, "stock buffer", 0, 100);
        if (p.hours) m.hours = { open: str(p.hours.open, "open", 5), close: str(p.hours.close, "close", 5) };
        if (p.status) m.status = p.status;
        audit(db, a, "merchant.update", "merchant", m.id, p as Record<string, unknown>);
        return { ok: true };
      }
      case "createMerchant": {
        const id = uid("m");
        const zone = db.zones[0];
        db.merchants.push({
          id, name: str(b.name, "name", 80), type: b.type === "restaurant" ? "restaurant" : "supermarket", address: str(b.address, "address", 200),
          coordinates: { lat: num(b.lat, "lat", -90, 90), lng: num(b.lng, "lng", -180, 180) }, hours: { open: "08:00", close: "22:00" },
          status: "paused", pausedByAdmin: false, serviceZoneId: zone.id, minOrderValue: 99, responseWindowMin: 5, commissionRatePct: 2,
          stockBufferQty: 1, image: b.type === "restaurant" ? "/images/cat_restaurants.jpg" : "/images/cat_supermarkets.jpg",
        });
        db.integrations.push({ id: uid("i"), merchantId: id, vendor: "Not configured", version: "", mode: "csv_fallback", status: "not_configured", secretReference: "", lastSuccessAt: null, lastSyncAttemptAt: null, staleAfterMin: 1440, supportsOrderInjection: false });
        audit(db, a, "merchant.create", "merchant", id);
        return { ok: true, id };
      }
      case "updateZone": {
        const z = db.zones.find((x) => x.id === b.zoneId);
        if (!z) throw new HttpError(404, "Zone not found");
        if (b.active != null) z.active = !!b.active;
        if (b.radiusKm != null) z.radiusKm = num(b.radiusKm, "radius", 0.5, 50);
        audit(db, a, "zone.update", "zone", z.id, { active: z.active, radiusKm: z.radiusKm });
        return { ok: true };
      }
      case "updateProduct": {
        const p = db.products.find((x) => x.id === b.productId);
        if (!p) throw new HttpError(404, "Product not found");
        if (b.status) p.status = b.status === "paused" ? "paused" : "active";
        audit(db, a, "product.status", "product", p.id, { status: p.status });
        return { ok: true };
      }
      case "resolveReport": {
        const r = db.productReports.find((x) => x.id === b.reportId);
        if (r) r.resolved = true;
        return { ok: true };
      }
      // ---- Users / riders ----
      case "createUser": {
        const phone = str(b.phone, "phone", 20).replace(/\D/g, "").slice(-10);
        if (phone.length !== 10) throw new HttpError(400, "Invalid phone");
        if (db.users.some((u) => u.phone === phone)) throw new HttpError(409, "Phone already registered");
        const role = str(b.role, "role") as Role;
        if (!["merchant_operator", "merchant_manager", "rider", "admin"].includes(role)) throw new HttpError(400, "Invalid role");
        const user = { id: uid("u"), phone, name: str(b.name, "name", 60), role, status: "active" as const, merchantId: role.startsWith("merchant") ? str(b.merchantId, "merchantId") : undefined, createdAt: nowIso() };
        db.users.push(user);
        if (role === "rider") db.riders.push({ id: uid("r"), userId: user.id, availability: "offline", verificationStatus: "pending", vehicle: typeof b.vehicle === "string" ? b.vehicle : "" });
        audit(db, a, "user.create", "user", user.id, { role });
        return { ok: true };
      }
      case "setUserStatus": {
        const u = db.users.find((x) => x.id === b.userId);
        if (!u) throw new HttpError(404, "User not found");
        if (u.id === a) throw new HttpError(400, "You cannot disable yourself");
        u.status = b.status === "disabled" ? "disabled" : "active"; // disabled → sessions revoked on next request
        audit(db, a, "user.status", "user", u.id, { status: u.status });
        return { ok: true };
      }
      case "verifyRider": {
        const r = db.riders.find((x) => x.id === b.riderId);
        if (!r) throw new HttpError(404, "Rider not found");
        r.verificationStatus = "verified";
        audit(db, a, "rider.verify", "rider", r.id);
        return { ok: true };
      }
      // ---- Integrations (ADM-06) ----
      case "syncIntegration":
        return { ok: true, ...(await syncCatalogue(db, str(b.integrationId, "integrationId"), a)) };
      case "setIntegrationOutage": {
        const integ = db.integrations.find((i) => i.id === b.integrationId);
        if (!integ) throw new HttpError(404, "Integration not found");
        integ.status = b.down ? "down" : "healthy";
        audit(db, a, "integration.simulate_outage", "merchant_integration", integ.id, { down: !!b.down });
        return { ok: true };
      }
      case "retryEvent":
        await retryEvent(db, str(b.eventId, "eventId"), a);
        return { ok: true };
      case "runWorker":
        return { ok: true, ...(await runWorkerTick(db, { forceRetry: true })) };
      case "importCsv":
        return { ok: true, ...importCsv(db, str(b.merchantId, "merchantId"), str(b.csv, "csv", 2_000_000), a) };
      // ---- Settlement (§9.2) ----
      case "generateSettlements": {
        const period = new Date().toISOString().slice(0, 10);
        const due = db.orders.filter((o) => ["DELIVERED", "CLOSED"].includes(o.status) && o.settlementStatus === "unsettled");
        if (!due.length) throw new HttpError(409, "Nothing to settle");
        const group = (key: (o: typeof due[number]) => string | undefined, amt: (o: typeof due[number]) => number, partyType: "merchant" | "rider") => {
          const m = new Map<string, typeof due>();
          due.forEach((o) => { const k = key(o); if (k) m.set(k, [...(m.get(k) ?? []), o]); });
          for (const [partyId, os] of m) {
            db.settlements.push({ id: uid("st"), partyType, partyId, period, amount: sum(os.map(amt)), orderIds: os.map((o) => o.id), status: "pending", createdAt: nowIso() });
          }
        };
        group((o) => o.merchantId, (o) => o.priceSnapshot.merchantPayable, "merchant");
        group((o) => db.deliveries.find((d) => d.orderId === o.id && d.status === "DELIVERED")?.riderId, (o) => o.priceSnapshot.riderPayable, "rider");
        due.forEach((o) => { o.settlementStatus = "settled"; if (o.status === "DELIVERED") transition(db, o, "CLOSED", a, "admin", "Settled"); });
        audit(db, a, "settlement.generate", "settlement", period, { orders: due.length });
        return { ok: true };
      }
      case "markSettlementPaid": {
        const s = db.settlements.find((x) => x.id === b.settlementId);
        if (!s) throw new HttpError(404, "Settlement not found");
        s.status = "paid";
        s.transactionReference = str(b.reference, "reference", 100);
        audit(db, a, "settlement.paid", "settlement", s.id, { reference: s.transactionReference });
        return { ok: true };
      }
      default:
        throw new HttpError(400, "Unknown action");
    }
  });
});
