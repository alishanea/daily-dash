import { route, body } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { tx, HttpError } from "@/lib/db";
import { parseAddress } from "@/lib/address";

/** Edit an address, or make it the default with { makeDefault: true }. */
export const PATCH = route<{ id: string }>(async (req, { id }) => {
  const u = await requireRole("customer");
  const b = await body(req);
  return tx((db) => {
    const a = db.addresses.find((x) => x.id === id && x.userId === u.id);
    if (!a) throw new HttpError(404, "Address not found");
    if (b.makeDefault) {
      db.addresses.filter((x) => x.userId === u.id).forEach((x) => (x.isDefault = x.id === id));
    } else {
      Object.assign(a, parseAddress(b));
    }
    return { address: a };
  });
});

export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  const u = await requireRole("customer");
  return tx((db) => {
    const a = db.addresses.find((x) => x.id === id && x.userId === u.id);
    if (!a) throw new HttpError(404, "Address not found");
    db.addresses = db.addresses.filter((x) => x !== a);
    if (a.isDefault) {
      const next = db.addresses.find((x) => x.userId === u.id);
      if (next) next.isDefault = true;
    }
    return { ok: true };
  });
});
