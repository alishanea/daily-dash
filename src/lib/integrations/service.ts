import "server-only";
import crypto from "node:crypto";
import type { DB, IntegrationEvent, MerchantIntegration, Order } from "../types";
import { audit, nowIso, uid, HttpError } from "../db";
import { adapterFor, parseCatalogueCsv } from "./adapters";
import { AdapterError, type CanonicalMerchantStatus } from "./adapter";
import { adjustStock, transition, activeDelivery } from "../orders";

export const MAX_RETRIES = 5;
const backoffMs = (n: number) => Math.min(60_000 * 2 ** (n - 1), 30 * 60_000); // 1,2,4,8,16 min (bounded)

function event(db: DB, integ: MerchantIntegration, e: Partial<IntegrationEvent> & Pick<IntegrationEvent, "direction" | "eventType" | "status">) {
  const ev: IntegrationEvent = {
    id: uid("ie"), merchantId: integ.merchantId, integrationId: integ.id, externalId: null, payloadSummary: "",
    retryCount: 0, createdAt: nowIso(), ...e,
  };
  db.integrationEvents.push(ev);
  return ev;
}

/** Incremental catalogue + inventory sync from ERP (PRD §7.2). */
export async function syncCatalogue(db: DB, integrationId: string, actorId: string) {
  const integ = db.integrations.find((i) => i.id === integrationId);
  if (!integ) throw new HttpError(404, "Integration not found");
  integ.lastSyncAttemptAt = nowIso();
  if (integ.mode === "csv_fallback") throw new HttpError(400, "This merchant uses CSV import — upload a catalogue file instead");
  const adapter = adapterFor(db, integ);
  try {
    const [catalogue, stock] = await Promise.all([adapter.fetchCatalogue(), adapter.fetchInventory()]);
    let updated = 0;
    for (const item of catalogue) {
      const p = db.products.find((x) => x.merchantId === integ.merchantId && x.externalProductId === item.externalProductId);
      if (p) {
        if (p.price !== item.price || p.mrp !== item.mrp) updated++;
        Object.assign(p, { name: item.name, unit: item.unit, price: item.price, mrp: item.mrp, taxRatePct: item.taxRatePct });
      }
    }
    for (const s of stock) {
      const p = db.products.find((x) => x.merchantId === integ.merchantId && x.externalProductId === s.externalProductId);
      const inv = p && db.inventory.find((i) => i.productId === p.id);
      if (inv) { adjustStock(inv, s.quantity); inv.sourceUpdatedAt = s.sourceUpdatedAt; inv.syncedAt = nowIso(); }
    }
    integ.lastSuccessAt = nowIso();
    integ.status = "healthy";
    event(db, integ, { direction: "inbound", eventType: "catalogue.sync", status: "processed", payloadSummary: `${catalogue.length} items, ${stock.length} stock rows, ${updated} price changes` });
    audit(db, actorId, "integration.sync", "merchant_integration", integ.id, { items: catalogue.length });
    return { items: catalogue.length, updated };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    integ.status = "degraded";
    event(db, integ, { direction: "inbound", eventType: "catalogue.sync", status: "failed", error: msg });
    throw new HttpError(502, `Sync failed: ${msg}`);
  }
}

/** CSV import for merchants without a product API (PRD §7.3 fallback). */
export function importCsv(db: DB, merchantId: string, csv: string, actorId: string) {
  const integ = db.integrations.find((i) => i.merchantId === merchantId);
  if (!integ) throw new HttpError(404, "Integration not found");
  let rows;
  try { rows = parseCatalogueCsv(csv); } catch (e) { throw new HttpError(400, (e as Error).message); }
  let created = 0, updated = 0;
  for (const r of rows) {
    let cat = db.categories.find((c) => c.merchantId === merchantId && c.name.toLowerCase() === r.category.toLowerCase());
    if (!cat) {
      cat = { id: uid("cat"), merchantId, name: r.category, displayOrder: db.categories.filter((c) => c.merchantId === merchantId).length + 1 };
      db.categories.push(cat);
    }
    let p = db.products.find((x) => x.merchantId === merchantId && x.sku === r.sku);
    if (!p) {
      p = { id: uid("p"), merchantId, externalProductId: `CSV-${r.sku}`, sku: r.sku, name: r.name, description: "", categoryId: cat.id, unit: r.unit, image: "/images/cat_more.jpg", price: r.price, mrp: r.mrp, taxRatePct: r.taxRatePct, status: "active" };
      db.products.push(p);
      db.inventory.push({ productId: p.id, merchantId, availableQuantity: 0, stockStatus: "out_of_stock", sourceUpdatedAt: nowIso(), syncedAt: nowIso() });
      created++;
    } else {
      Object.assign(p, { name: r.name, unit: r.unit, price: r.price, mrp: r.mrp, taxRatePct: r.taxRatePct, categoryId: cat.id });
      updated++;
    }
    const inv = db.inventory.find((i) => i.productId === p!.id)!;
    adjustStock(inv, r.stock);
    inv.syncedAt = inv.sourceUpdatedAt = nowIso();
  }
  integ.lastSuccessAt = nowIso();
  event(db, integ, { direction: "inbound", eventType: "catalogue.csv_import", status: "processed", payloadSummary: `${created} created, ${updated} updated` });
  audit(db, actorId, "catalogue.csv_import", "merchant", merchantId, { created, updated });
  return { created, updated };
}

/**
 * PRD §7.5: send the order to ERP/POS with idempotency key; record ack.
 * Never marks CONFIRMED on send alone — merchant acceptance (ERP status or dashboard) confirms.
 */
export async function transmitOrder(db: DB, order: Order, actorId = "system") {
  const integ = db.integrations.find((i) => i.merchantId === order.merchantId);
  if (order.status === "PENDING_VALIDATION") transition(db, order, "PENDING_MERCHANT", "system", "system", "Validated; submitting to merchant");
  if (!integ || !integ.supportsOrderInjection || integ.mode === "csv_fallback") {
    order.integrationState = "fallback_queue";
    if (integ) event(db, integ, { direction: "outbound", eventType: "order.fallback_queue", status: "processed", orderId: order.id, payloadSummary: "Routed to merchant dashboard (no order API)" });
    return;
  }
  const adapter = adapterFor(db, integ);
  const items = db.orderItems.filter((i) => i.orderId === order.id);
  const prior = db.integrationEvents.find((e) => e.orderId === order.id && e.eventType === "order.create" && e.status !== "processed");
  try {
    const res = await adapter.createOrder({
      idempotencyKey: `dd-order-${order.id}`,
      dailyDashOrderId: order.id,
      lines: items.map((i) => ({ externalProductId: i.externalProductId, name: i.nameSnapshot, quantity: i.quantity, unitPrice: i.unitPrice })),
      customer: { name: "DailyDash customer", phoneMasked: "masked", address: order.addressSnapshot.address, instructions: order.addressSnapshot.deliveryInstructions },
    });
    order.externalOrderId = res.externalOrderId;
    order.integrationState = res.acknowledged ? "acknowledged" : "pending";
    if (res.acknowledged) order.erpAckAt = nowIso();
    if (prior) { prior.status = "processed"; prior.nextRetryAt = undefined; }
    else event(db, integ, { direction: "outbound", eventType: "order.create", status: "processed", orderId: order.id, externalId: res.externalOrderId, payloadSummary: `${items.length} lines` });
    integ.status = "healthy";
  } catch (e) {
    const retryable = e instanceof AdapterError ? e.retryable : true;
    const msg = e instanceof Error ? e.message : String(e);
    integ.status = "down" === integ.status ? "down" : "degraded";
    const ev = prior ?? event(db, integ, { direction: "outbound", eventType: "order.create", status: "pending_retry", orderId: order.id, payloadSummary: `${items.length} lines` });
    ev.retryCount += prior ? 1 : 0;
    ev.error = msg;
    if (!retryable || ev.retryCount >= MAX_RETRIES) {
      ev.status = "dead_letter";
      ev.nextRetryAt = undefined;
      order.integrationState = "failed";
      audit(db, actorId, "integration.dead_letter", "order", order.id, { error: msg });
    } else {
      ev.status = "pending_retry";
      ev.nextRetryAt = new Date(Date.now() + backoffMs(ev.retryCount + 1)).toISOString();
      order.integrationState = "pending";
    }
  }
}

/** Background worker tick: retry due jobs, expire unanswered orders, flag stale catalogues. */
export async function runWorkerTick(db: DB, opts: { forceRetry?: boolean } = {}) {
  const now = Date.now();
  let retried = 0, expired = 0;
  for (const ev of db.integrationEvents.filter((e) => e.status === "pending_retry" && e.orderId)) {
    if (!opts.forceRetry && ev.nextRetryAt && new Date(ev.nextRetryAt).getTime() > now) continue;
    const order = db.orders.find((o) => o.id === ev.orderId);
    if (!order || order.status !== "PENDING_MERCHANT") { ev.status = "processed"; continue; }
    await transmitOrder(db, order);
    retried++;
  }
  for (const o of db.orders.filter((x) => x.status === "PENDING_MERCHANT")) {
    const m = db.merchants.find((x) => x.id === o.merchantId)!;
    const ageMin = (now - new Date(o.createdAt).getTime()) / 60_000;
    // escalate at window; auto-expire at 3× window if admin hasn't acted
    if (ageMin > m.responseWindowMin * 3) {
      transition(db, o, "EXPIRED", "system", "system", "Merchant did not respond in time");
      expired++;
    }
  }
  for (const integ of db.integrations) {
    if (integ.lastSuccessAt && now - new Date(integ.lastSuccessAt).getTime() > integ.staleAfterMin * 60_000 && integ.status === "healthy") integ.status = "degraded";
  }
  return { retried, expired };
}

/** Manually retry one dead-lettered / pending job from admin. */
export async function retryEvent(db: DB, eventId: string, actorId: string) {
  const ev = db.integrationEvents.find((e) => e.id === eventId);
  if (!ev || !ev.orderId) throw new HttpError(404, "Retryable job not found");
  const order = db.orders.find((o) => o.id === ev.orderId)!;
  if (order.status !== "PENDING_MERCHANT") throw new HttpError(409, `Order is ${order.status}; nothing to retry`);
  ev.status = "pending_retry";
  ev.retryCount = Math.min(ev.retryCount, MAX_RETRIES - 1);
  audit(db, actorId, "integration.retry", "integration_event", ev.id);
  await transmitOrder(db, order, actorId);
  return ev;
}

// ---- Inbound webhooks (PRD §7.4) ----

export function webhookSecret(integ: MerchantIntegration) {
  return process.env[`${integ.secretReference}_WEBHOOK`] ?? (process.env.NODE_ENV === "production" ? null : "dev-webhook-secret");
}

export function signWebhook(secret: string, timestamp: string, body: string) {
  return crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

const STATUS_MAP: Record<CanonicalMerchantStatus, Order["status"] | null> = {
  ACCEPTED: "CONFIRMED", REJECTED: "REJECTED", PREPARING: "PREPARING", READY: "READY_FOR_PICKUP", BILLED: null, UNKNOWN: null,
};

export function handleWebhook(db: DB, integ: MerchantIntegration, headers: { signature: string | null; timestamp: string | null }, rawBody: string) {
  const secret = webhookSecret(integ);
  if (!secret) throw new HttpError(503, "Webhook secret not configured");
  const ts = headers.timestamp;
  if (!ts || !headers.signature) throw new HttpError(401, "Missing signature");
  if (Math.abs(Date.now() - Number(ts) * 1000) > 5 * 60_000) throw new HttpError(401, "Expired event"); // replay window
  const expected = signWebhook(secret, ts, rawBody);
  if (expected.length !== headers.signature.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(headers.signature))) {
    throw new HttpError(401, "Invalid signature");
  }
  const body = JSON.parse(rawBody) as { eventId: string; type: string; externalOrderId?: string; status?: CanonicalMerchantStatus; sku?: string; quantity?: number; reason?: string };
  if (db.integrationEvents.some((e) => e.integrationId === integ.id && e.externalId === body.eventId && e.direction === "inbound")) {
    return { duplicate: true };
  }
  const ev = event(db, integ, { direction: "inbound", eventType: body.type, externalId: body.eventId, status: "processed", payloadSummary: body.type });
  try {
    if (body.type === "order.status" && body.externalOrderId && body.status) {
      const order = db.orders.find((o) => o.externalOrderId === body.externalOrderId && o.merchantId === integ.merchantId);
      if (!order) throw new Error("Unknown external order");
      ev.orderId = order.id;
      const to = STATUS_MAP[body.status];
      if (to && order.status !== to) {
        if (to === "REJECTED") order.rejectReason = body.reason ?? "Rejected in POS";
        transition(db, order, to, `erp:${integ.id}`, "erp", `ERP status ${body.status}`);
        if (to === "READY_FOR_PICKUP" && activeDelivery(db, order.id)) transition(db, order, "RIDER_ASSIGNED", "system", "system", "Rider pre-assigned");
      }
    } else if (body.type === "inventory.update" && body.sku != null && body.quantity != null) {
      const p = db.products.find((x) => x.merchantId === integ.merchantId && x.sku === body.sku);
      const inv = p && db.inventory.find((i) => i.productId === p.id);
      if (!inv) throw new Error("Unknown SKU");
      adjustStock(inv, body.quantity);
      inv.syncedAt = inv.sourceUpdatedAt = nowIso();
    } else {
      throw new Error(`Unsupported event type ${body.type}`);
    }
    integ.lastSuccessAt = nowIso();
  } catch (e) {
    ev.status = "dead_letter";
    ev.error = (e as Error).message;
  }
  return { duplicate: false, status: ev.status };
}
