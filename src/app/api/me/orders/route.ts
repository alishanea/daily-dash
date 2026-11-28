import { route } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { read } from "@/lib/db";

export const GET = route(async () => {
  const u = await requireRole("customer");
  const db = read();
  return {
    orders: db.orders
      .filter((o) => o.customerId === u.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => ({
        id: o.id, status: o.status, paymentStatus: o.paymentStatus, total: o.priceSnapshot.customerTotal, createdAt: o.createdAt,
        merchant: db.merchants.find((m) => m.id === o.merchantId)?.name,
        itemCount: db.orderItems.filter((i) => i.orderId === o.id).length,
      })),
  };
});
