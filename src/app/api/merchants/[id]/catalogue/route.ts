import { route } from "@/lib/api";
import { read, HttpError } from "@/lib/db";
import { isMerchantOpen } from "@/lib/pricing";
import { isStale } from "@/lib/orders";

export const GET = route<{ id: string }>(async (_req, { id }) => {
  const db = read();
  const m = db.merchants.find((x) => x.id === id);
  if (!m) throw new HttpError(404, "Merchant not found");
  const stale = isStale(db, id);
  const integ = db.integrations.find((i) => i.merchantId === id);
  const buffer = integ?.mode === "csv_fallback" ? m.stockBufferQty : 0;
  return {
    merchant: { id: m.id, name: m.name, type: m.type, address: m.address, image: m.image, hours: m.hours, minOrderValue: m.minOrderValue, ...isMerchantOpen(m) },
    stale,
    lastSyncAt: integ?.lastSuccessAt,
    categories: db.categories.filter((c) => c.merchantId === id).sort((a, b) => a.displayOrder - b.displayOrder),
    products: db.products.filter((p) => p.merchantId === id).map((p) => {
      const inv = db.inventory.find((i) => i.productId === p.id);
      const qty = Math.max(0, (inv?.availableQuantity ?? 0) - buffer);
      const availability = stale ? "stale" : p.status !== "active" || qty === 0 ? "unavailable" : qty < 5 ? "low" : "available";
      return {
        id: p.id, name: p.name, description: p.description, categoryId: p.categoryId, unit: p.unit, image: p.image,
        price: p.price, mrp: p.mrp, availability, maxQty: Math.min(qty, 50),
      };
    }),
  };
});
