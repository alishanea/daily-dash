import { route, body, str } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { read } from "@/lib/db";
import { validateCheckout, type CartLineInput } from "@/lib/orders";

export const POST = route(async (req) => {
  const u = await requireRole("customer");
  const b = await body<{ merchantId: string; lines: CartLineInput[]; addressId: string; paymentMethod?: "COD" | "ONLINE" }>(req);
  const v = validateCheckout(
    read(), str(b.merchantId, "merchantId"), Array.isArray(b.lines) ? b.lines : [], str(b.addressId, "addressId"), u.id,
    b.paymentMethod === "ONLINE" ? "ONLINE" : "COD",
  );
  return { ok: v.ok, blocking: v.blocking, issues: v.issues, price: v.price, onlinePaymentEnabled: Boolean(process.env.PAYMENT_GATEWAY_KEY) };
});
