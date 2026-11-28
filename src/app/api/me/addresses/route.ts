import { route, body, str, num } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { read, tx, uid } from "@/lib/db";

export const GET = route(async () => {
  const u = await requireRole("customer");
  return { addresses: read().addresses.filter((a) => a.userId === u.id) };
});

export const POST = route(async (req) => {
  const u = await requireRole("customer");
  const b = await body<{ label?: string; address: string; lat: number; lng: number; deliveryInstructions?: string; makeDefault?: boolean }>(req);
  const address = str(b.address, "address", 300);
  const lat = num(b.lat, "latitude", -90, 90);
  const lng = num(b.lng, "longitude", -180, 180);
  return tx((db) => {
    const mine = db.addresses.filter((a) => a.userId === u.id);
    const isDefault = !!b.makeDefault || mine.length === 0;
    if (isDefault) mine.forEach((a) => (a.isDefault = false));
    const a = {
      id: uid("addr"), userId: u.id, label: (b.label || "Address").slice(0, 30), address, coordinates: { lat, lng },
      deliveryInstructions: (b.deliveryInstructions || "").slice(0, 300), isDefault,
    };
    db.addresses.push(a);
    return { address: a };
  });
});
