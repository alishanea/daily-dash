import { route, body } from "@/lib/api";
import { tx, uid, nowIso, HttpError } from "@/lib/db";

/** Contact form. Messages are stored for the admin team; email delivery is a TODO once a provider is chosen. */
export const POST = route(async (req) => {
  const b = await body<Record<string, string>>(req);
  if (b.website) return { ok: true }; // honeypot
  const email = String(b.email ?? "").trim().slice(0, 120);
  const message = String(b.message ?? "").trim().slice(0, 2000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Please enter a valid email address.");
  if (!message) throw new HttpError(400, "Please write a message.");
  await tx((db) => {
    db.contactMessages ??= [];
    db.contactMessages.push({
      id: uid("msg"), name: String(b.name ?? "").trim().slice(0, 60), email,
      phone: String(b.phone ?? "").trim().slice(0, 15), message, createdAt: nowIso(),
    });
  });
  return { ok: true };
});
