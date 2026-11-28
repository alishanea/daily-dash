import { route } from "@/lib/api";
import { read } from "@/lib/db";
import { isMerchantOpen } from "@/lib/pricing";
import { isStale } from "@/lib/orders";

export const GET = route(async () => {
  const db = read();
  return {
    merchants: db.merchants.map((m) => ({
      id: m.id, name: m.name, type: m.type, address: m.address, image: m.image, hours: m.hours, minOrderValue: m.minOrderValue,
      ...isMerchantOpen(m), stale: isStale(db, m.id),
    })),
  };
});
