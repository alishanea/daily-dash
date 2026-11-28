import "server-only";
import crypto from "node:crypto";
import type { DB, Order, OrderItem, OrderStatus, OrderStatusEvent, User } from "./types";
import { HttpError, audit, nowIso, uid } from "./db";
import { checkServiceability, computePrice, isMerchantOpen } from "./pricing";

// Canonical state machine (PRD §8)
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_VALIDATION: ["PENDING_MERCHANT", "FAILED"],
  PENDING_MERCHANT: ["CONFIRMED", "REJECTED", "EXPIRED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCEL_REQUESTED", "CANCELLED"],
  PREPARING: ["READY_FOR_PICKUP", "CANCEL_REQUESTED"],
  READY_FOR_PICKUP: ["RIDER_ASSIGNED", "PICKED_UP", "CANCEL_REQUESTED"],
  RIDER_ASSIGNED: ["PICKED_UP", "DELIVERY_EXCEPTION", "READY_FOR_PICKUP"],
  PICKED_UP: ["OUT_FOR_DELIVERY", "DELIVERY_EXCEPTION"],
  OUT_FOR_DELIVERY: ["DELIVERED", "DELIVERY_EXCEPTION"],
  DELIVERED: ["CLOSED"],
  CLOSED: [],
  REJECTED: [],
  CANCELLED: [],
  EXPIRED: [],
  FAILED: [],
  CANCEL_REQUESTED: ["CANCELLED", "PREPARING", "READY_FOR_PICKUP"],
  DELIVERY_EXCEPTION: ["RIDER_ASSIGNED", "READY_FOR_PICKUP", "RETURNED", "DELIVERED", "CANCELLED"],
  RETURNED: ["CANCELLED"],
};

// Rider can be pre-assigned while the merchant is still preparing; delivery status tracks that separately.
export const CUSTOMER_CANCELLABLE: OrderStatus[] = ["PENDING_VALIDATION", "PENDING_MERCHANT", "CONFIRMED"];
export const TERMINAL: OrderStatus[] = ["CLOSED", "REJECTED", "CANCELLED", "EXPIRED", "FAILED", "DELIVERED"];

export function transition(db: DB, order: Order, to: OrderStatus, actorId: string, source: OrderStatusEvent["source"], note?: string) {
  if (!TRANSITIONS[order.status].includes(to)) {
    throw new HttpError(409, `Cannot move order from ${order.status} to ${to}`);
  }
  db.statusEvents.push({ id: uid("ev"), orderId: order.id, fromStatus: order.status, toStatus: to, actorId, source, timestamp: nowIso(), note });
  order.status = to;
  order.updatedAt = nowIso();
  onEnter(db, order, to, actorId);
}

function onEnter(db: DB, order: Order, to: OrderStatus, actorId: string) {
  // Release reserved stock when an order does not proceed
  if (["REJECTED", "CANCELLED", "EXPIRED"].includes(to)) {
    for (const it of db.orderItems.filter((i) => i.orderId === order.id)) {
      const inv = db.inventory.find((x) => x.productId === it.productId);
      if (inv) adjustStock(inv, inv.availableQuantity + it.quantity);
    }
    const pay = db.payments.find((p) => p.orderId === order.id);
    if (pay) {
      if (pay.status === "PAID") { pay.status = "REFUND_PENDING"; order.paymentStatus = "REFUND_PENDING"; }
      else if (pay.status === "COD_PENDING") { pay.status = "NOT_REQUIRED"; order.paymentStatus = "NOT_REQUIRED"; }
      pay.updatedAt = nowIso();
    }
    const d = activeDelivery(db, order.id);
    if (d) d.status = "REASSIGNED";
  }
  if (to === "DELIVERED") {
    const pay = db.payments.find((p) => p.orderId === order.id);
    if (pay && pay.status === "COD_PENDING") { pay.status = "COD_COLLECTED"; order.paymentStatus = "COD_COLLECTED"; pay.updatedAt = nowIso(); }
  }
  notify(db, order, to, actorId);
}

/** Notification hook: provider (SMS/WhatsApp/push) to be selected (PRD §12.1). Logged as an integration event. */
function notify(db: DB, order: Order, to: OrderStatus, _actorId: string) {
  const customerFacing: OrderStatus[] = ["CONFIRMED", "REJECTED", "EXPIRED", "RIDER_ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];
  if (!customerFacing.includes(to)) return;
  db.integrationEvents.push({
    id: uid("ie"), merchantId: order.merchantId, integrationId: "notifications", direction: "outbound",
    eventType: `notify.customer.${to.toLowerCase()}`, externalId: null, orderId: order.id,
    payloadSummary: `Order ${order.id} → ${to}`, status: "processed", retryCount: 0, createdAt: nowIso(),
  });
}

export function adjustStock(inv: DB["inventory"][number], qty: number) {
  inv.availableQuantity = Math.max(0, qty);
  inv.stockStatus = inv.availableQuantity === 0 ? "out_of_stock" : inv.availableQuantity < 5 ? "low" : "in_stock";
}

export const activeDelivery = (db: DB, orderId: string) =>
  db.deliveries.find((d) => d.orderId === orderId && !["REASSIGNED", "DECLINED"].includes(d.status));

export function isStale(db: DB, merchantId: string) {
  const integ = db.integrations.find((i) => i.merchantId === merchantId);
  if (!integ?.lastSuccessAt) return true;
  return Date.now() - new Date(integ.lastSuccessAt).getTime() > integ.staleAfterMin * 60_000;
}

export interface CartLineInput { productId: string; quantity: number; expectedPrice: number }

export interface ValidationIssue { productId: string; kind: "price_changed" | "unavailable" | "insufficient_stock" | "stale"; message: string; currentPrice?: number; availableQty?: number }

/** PRD CUS-07 / §5.4 / §8.1 checkout validation. Pure — does not mutate. */
export function validateCheckout(db: DB, merchantId: string, lines: CartLineInput[], addressId: string, userId: string, method: "COD" | "ONLINE") {
  const merchant = db.merchants.find((m) => m.id === merchantId);
  if (!merchant) throw new HttpError(404, "Merchant not found");
  if (!lines.length) throw new HttpError(400, "Cart is empty");
  const blocking: string[] = [];
  const issues: ValidationIssue[] = [];

  const open = isMerchantOpen(merchant);
  if (!open.open) blocking.push(open.reason!);

  const address = db.addresses.find((a) => a.id === addressId && a.userId === userId);
  if (!address) throw new HttpError(400, "Select a delivery address");
  const svc = checkServiceability(db, merchant, address.coordinates);
  if (!svc.ok) blocking.push(svc.reason);

  const stale = isStale(db, merchantId);
  const integ = db.integrations.find((i) => i.merchantId === merchantId);
  const liveValidation = integ?.mode !== "csv_fallback";

  const priced = lines.map((l) => {
    const p = db.products.find((x) => x.id === l.productId);
    if (!p || p.merchantId !== merchantId) throw new HttpError(400, "Cart contains items from another merchant");
    if (!Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > 50) throw new HttpError(400, "Invalid quantity");
    const inv = db.inventory.find((i) => i.productId === p.id);
    const buffer = liveValidation ? 0 : merchant.stockBufferQty;
    const avail = Math.max(0, (inv?.availableQuantity ?? 0) - buffer);
    if (p.status !== "active" || avail === 0) issues.push({ productId: p.id, kind: "unavailable", message: `${p.name} is unavailable` });
    else if (avail < l.quantity) issues.push({ productId: p.id, kind: "insufficient_stock", message: `Only ${avail} × ${p.name} available`, availableQty: avail });
    if (stale) issues.push({ productId: p.id, kind: "stale", message: `${p.name}: stock data is out of date` });
    if (Math.abs(p.price - l.expectedPrice) > 0.001) issues.push({ productId: p.id, kind: "price_changed", message: `${p.name} price changed from ₹${l.expectedPrice} to ₹${p.price}`, currentPrice: p.price });
    return { product: p, quantity: l.quantity, unitPrice: p.price, mrp: p.mrp, taxRatePct: p.taxRatePct };
  });

  const price = computePrice(db.pricing, merchant, priced, svc.ok ? svc.distanceKm : svc.distanceKm ?? 0, method);
  const net = price.itemSubtotal - price.itemDiscount;
  if (net < merchant.minOrderValue) blocking.push(`Minimum order value is ₹${merchant.minOrderValue}`);

  return { ok: blocking.length === 0 && issues.length === 0, blocking, issues, price, merchant, address, priced };
}

/** Creates the order once per idempotency key (PRD §7.4, acceptance: no duplicates on retry). */
export function createOrder(db: DB, user: User, input: { merchantId: string; lines: CartLineInput[]; addressId: string; paymentMethod: "COD" | "ONLINE"; idempotencyKey: string; note?: string }) {
  const existing = db.orders.find((o) => o.idempotencyKey === input.idempotencyKey && o.customerId === user.id);
  if (existing) return { order: existing, duplicate: true };

  if (input.paymentMethod === "ONLINE" && !process.env.PAYMENT_GATEWAY_KEY) {
    throw new HttpError(400, "Online payment is not enabled yet — choose Cash on Delivery");
  }

  const v = validateCheckout(db, input.merchantId, input.lines, input.addressId, user.id, input.paymentMethod);
  if (!v.ok) throw new HttpError(409, "Checkout needs your attention", { blocking: v.blocking, issues: v.issues, price: v.price });

  db.seq += 1;
  const id = `DD-${db.seq}`;
  const t = nowIso();
  const order: Order = {
    id, customerId: user.id, merchantId: input.merchantId, status: "PENDING_VALIDATION",
    paymentStatus: input.paymentMethod === "COD" ? "COD_PENDING" : "PAID", paymentMethod: input.paymentMethod,
    addressSnapshot: { ...v.address }, priceSnapshot: v.price, externalOrderId: null, erpAckAt: null,
    integrationState: "not_sent", idempotencyKey: input.idempotencyKey,
    deliveryOtp: String(crypto.randomInt(1000, 10000)), settlementStatus: "unsettled", createdAt: t, updatedAt: t,
    note: input.note?.trim().slice(0, 500) || undefined,
  };
  db.orders.push(order);
  db.statusEvents.push({ id: uid("ev"), orderId: id, fromStatus: null, toStatus: "PENDING_VALIDATION", actorId: user.id, source: "customer", timestamp: t });

  for (const l of v.priced) {
    const item: OrderItem = {
      id: uid("oi"), orderId: id, productId: l.product.id, externalProductId: l.product.externalProductId,
      nameSnapshot: l.product.name, unit: l.product.unit, quantity: l.quantity, unitPrice: l.unitPrice,
      taxRatePct: l.taxRatePct, lineTotal: Math.round(l.unitPrice * l.quantity * 100) / 100,
    };
    db.orderItems.push(item);
    const inv = db.inventory.find((i) => i.productId === l.product.id);
    if (inv) adjustStock(inv, inv.availableQuantity - l.quantity); // soft reservation
  }
  db.payments.push({ id: uid("pay"), orderId: id, providerReference: null, method: input.paymentMethod, amount: v.price.customerTotal, status: order.paymentStatus, updatedAt: t });
  audit(db, user.id, "order.create", "order", id, { total: v.price.customerTotal });
  return { order, duplicate: false };
}

export function orderView(db: DB, o: Order, opts: { forRole: User["role"] }) {
  const merchant = db.merchants.find((m) => m.id === o.merchantId)!;
  const customer = db.users.find((u) => u.id === o.customerId);
  const d = activeDelivery(db, o.id);
  const rider = d && db.riders.find((r) => r.id === d.riderId);
  const riderUser = rider && db.users.find((u) => u.id === rider.userId);
  const items = db.orderItems.filter((i) => i.orderId === o.id);
  const events = db.statusEvents.filter((e) => e.orderId === o.id);
  const showContact = opts.forRole === "admin" || (opts.forRole === "rider" && !TERMINAL.includes(o.status));
  return {
    ...o,
    // OTP is shown only to the customer; riders must obtain it from the customer
    deliveryOtp: opts.forRole === "customer" ? o.deliveryOtp : undefined,
    merchant: { id: merchant.id, name: merchant.name, type: merchant.type, address: merchant.address, coordinates: merchant.coordinates },
    customer: { name: customer?.name ?? "Customer", phone: showContact ? customer?.phone : customer ? `******${customer.phone.slice(-4)}` : undefined },
    delivery: d ? { ...d, riderName: riderUser?.name, riderPhone: opts.forRole !== "merchant_operator" && opts.forRole !== "merchant_manager" ? riderUser?.phone : undefined } : null,
    items,
    events,
  };
}
