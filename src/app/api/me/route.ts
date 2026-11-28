import { route, body } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { tx, HttpError } from "@/lib/db";

/** Update the signed-in customer's name and email. The phone number is the login and can't change here. */
export const PATCH = route(async (req) => {
  const u = await requireRole("customer");
  const b = await body<{ name?: string; email?: string }>(req);
  const name = String(b.name ?? "").trim().slice(0, 60);
  const email = String(b.email ?? "").trim().slice(0, 120);
  if (!name) throw new HttpError(400, "Enter your name");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address");
  return tx((db) => {
    const me = db.users.find((x) => x.id === u.id)!;
    me.name = name;
    me.email = email || undefined;
    return { ok: true };
  });
});
