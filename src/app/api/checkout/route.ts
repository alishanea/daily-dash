import { route, body, str } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { read, tx, HttpError } from "@/lib/db";
import { createOrder, validateCheckout, type CartLineInput } from "@/lib/orders";
import { transmitOrder } from "@/lib/integrations/service";

type Body = { lines: CartLineInput[]; addressId: string; idempotencyKey?: string; place?: boolean; note?: string };

/** One cart can hold items from several shops; each shop gets its own order. */
function groupByMerchant(lines: CartLineInput[]) {
  const db = read();
  const groups = new Map<string, CartLineInput[]>();
  for (const l of lines) {
    const p = db.products.find((x) => x.id === l.productId);
    if (!p) throw new HttpError(400, "An item in your cart is no longer sold. Remove it and try again.");
    groups.set(p.merchantId, [...(groups.get(p.merchantId) ?? []), l]);
  }
  return groups;
}

export const POST = route(async (req) => {
  const u = await requireRole("customer");
  const b = await body<Body>(req);
  const lines = Array.isArray(b.lines) ? b.lines : [];
  if (!lines.length) throw new HttpError(400, "Your cart is empty");
  const addressId = str(b.addressId, "addressId");
  const groups = groupByMerchant(lines);

  if (!b.place) {
    // Preview: validate every shop's part of the cart and return the totals.
    const db = read();
    const parts = [...groups].map(([merchantId, ls]) => {
      const v = validateCheckout(db, merchantId, ls, addressId, u.id, "COD");
      return { merchantId, merchantName: v.merchant.name, ok: v.ok, blocking: v.blocking, issues: v.issues, price: v.price };
    });
    const total = parts.reduce((s, p) => s + p.price.customerTotal, 0);
    const mrpTotal = parts.reduce((s, p) => s + p.price.itemSubtotal, 0);
    const savings = parts.reduce((s, p) => s + p.price.itemDiscount, 0);
    const tax = parts.reduce((s, p) => s + p.price.taxAmount, 0);
    return { ok: parts.every((p) => p.ok), parts, total, mrpTotal, savings, tax };
  }

  const key = str(b.idempotencyKey, "idempotencyKey", 100);
  // All shops' orders are created together; if one fails, none are kept.
  return tx(async (db) => {
    const orderIds: string[] = [];
    for (const [merchantId, ls] of groups) {
      const { order, duplicate } = createOrder(db, u, { merchantId, lines: ls, addressId, paymentMethod: "COD", idempotencyKey: `${key}:${merchantId}`, note: typeof b.note === "string" ? b.note : undefined });
      if (!duplicate) await transmitOrder(db, order, u.id);
      orderIds.push(order.id);
    }
    return { orderIds };
  });
});
