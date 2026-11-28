import { route, body } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { read, tx, uid, HttpError } from "@/lib/db";
import { parseAddress } from "@/lib/address";

export const GET = route(async () => {
  const u = await requireRole("customer");
  const list = read().addresses.filter((a) => a.userId === u.id);
  return { addresses: [...list].sort((a, b) => Number(b.isDefault) - Number(a.isDefault)) };
});

export const POST = route(async (req) => {
  const u = await requireRole("customer");
  const a = parseAddress(await body(req));
  return tx((db) => {
    const mine = db.addresses.filter((x) => x.userId === u.id);
    if (mine.length >= 20) throw new HttpError(400, "You can save up to 20 addresses");
    mine.forEach((x) => (x.isDefault = false)); // a newly added address becomes the default
    const saved = { id: uid("addr"), userId: u.id, ...a, isDefault: true };
    db.addresses.push(saved);
    return { address: saved };
  });
});
