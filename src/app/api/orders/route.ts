import { route, body, str } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { tx } from "@/lib/db";
import { createOrder, type CartLineInput } from "@/lib/orders";
import { transmitOrder } from "@/lib/integrations/service";

export const POST = route(async (req) => {
  const u = await requireRole("customer");
  const b = await body<{ merchantId: string; lines: CartLineInput[]; addressId: string; paymentMethod: "COD" | "ONLINE"; idempotencyKey: string }>(req);
  const idempotencyKey = str(b.idempotencyKey, "idempotencyKey", 100);
  return tx(async (db) => {
    const { order, duplicate } = createOrder(db, u, {
      merchantId: str(b.merchantId, "merchantId"),
      lines: Array.isArray(b.lines) ? b.lines : [],
      addressId: str(b.addressId, "addressId"),
      paymentMethod: b.paymentMethod === "ONLINE" ? "ONLINE" : "COD",
      idempotencyKey,
    });
    if (!duplicate) await transmitOrder(db, order, u.id);
    return { orderId: order.id, duplicate };
  });
});
