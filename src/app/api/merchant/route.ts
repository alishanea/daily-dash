import { route, body } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { tx, audit, HttpError } from "@/lib/db";
import { orderView, isStale } from "@/lib/orders";
import { isMerchantOpen } from "@/lib/pricing";
import { runWorkerTick } from "@/lib/integrations/service";

// Merchant portal data: own merchant only (tenant isolation enforced server-side).
export const GET = route(async () => {
  const u = await requireRole("merchant_operator", "merchant_manager");
  return tx(async (db) => {
    await runWorkerTick(db); // lightweight in-process worker; production uses a durable queue
    const m = db.merchants.find((x) => x.id === u.merchantId);
    if (!m) throw new HttpError(403, "No merchant linked to this account");
    const integ = db.integrations.find((i) => i.merchantId === m.id);
    const orders = db.orders.filter((o) => o.merchantId === m.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const delivered = orders.filter((o) => ["DELIVERED", "CLOSED"].includes(o.status));
    return {
      role: u.role,
      merchant: { ...m, ...isMerchantOpen(m) },
      integration: integ && { vendor: integ.vendor, mode: integ.mode, status: integ.status, lastSuccessAt: integ.lastSuccessAt, stale: isStale(db, m.id), supportsOrderInjection: integ.supportsOrderInjection },
      orders: orders.slice(0, 100).map((o) => orderView(db, o, { forRole: u.role })),
      products: db.products.filter((p) => p.merchantId === m.id).map((p) => ({ ...p, inventory: db.inventory.find((i) => i.productId === p.id) })),
      reports: db.productReports.filter((r) => r.merchantId === m.id),
      statement: {
        orders: delivered.length,
        gross: sum(delivered.map((o) => o.priceSnapshot.itemSubtotal - o.priceSnapshot.itemDiscount)),
        commission: sum(delivered.map((o) => o.priceSnapshot.merchantCommission)),
        payable: sum(delivered.map((o) => o.priceSnapshot.merchantPayable)),
        settlements: db.settlements.filter((s) => s.partyType === "merchant" && s.partyId === m.id),
        unsettledPayable: sum(delivered.filter((o) => o.settlementStatus === "unsettled").map((o) => o.priceSnapshot.merchantPayable)),
      },
    };
  });
});

const sum = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) * 100) / 100;

// MER-06: pause online orders, operating hours, temporary closure
export const PATCH = route(async (req) => {
  const u = await requireRole("merchant_operator", "merchant_manager");
  const b = await body<{ status?: "active" | "paused" | "closed"; open?: string; close?: string; productId?: string; productStatus?: "active" | "paused"; reportProductId?: string; reportNote?: string }>(req);
  return tx((db) => {
    const m = db.merchants.find((x) => x.id === u.merchantId);
    if (!m) throw new HttpError(403, "No merchant linked");
    if (b.status) {
      if (!["active", "paused", "closed"].includes(b.status)) throw new HttpError(400, "Invalid status");
      m.status = b.status;
      audit(db, u.id, "merchant.status", "merchant", m.id, { status: b.status });
    }
    if (b.open || b.close) {
      if (u.role !== "merchant_manager") throw new HttpError(403, "Only managers can change hours");
      const re = /^([01]\d|2[0-3]):[0-5]\d$/;
      if ((b.open && !re.test(b.open)) || (b.close && !re.test(b.close))) throw new HttpError(400, "Use HH:MM time");
      m.hours = { open: b.open ?? m.hours.open, close: b.close ?? m.hours.close };
      audit(db, u.id, "merchant.hours", "merchant", m.id, { ...m.hours });
    }
    if (b.productId && b.productStatus) {
      if (u.role !== "merchant_manager") throw new HttpError(403, "Only managers can override availability");
      const p = db.products.find((x) => x.id === b.productId && x.merchantId === m.id);
      if (!p) throw new HttpError(404, "Product not found");
      p.status = b.productStatus === "paused" ? "paused" : "active";
      audit(db, u.id, "product.availability", "product", p.id, { status: p.status });
    }
    if (b.reportProductId) {
      const p = db.products.find((x) => x.id === b.reportProductId && x.merchantId === m.id);
      if (!p) throw new HttpError(404, "Product not found");
      db.productReports.push({ id: `rep_${Date.now()}`, merchantId: m.id, productId: p.id, note: (b.reportNote || "Incorrect product/price").slice(0, 300), createdAt: new Date().toISOString(), resolved: false });
      audit(db, u.id, "product.report", "product", p.id);
    }
    return { ok: true };
  });
});
