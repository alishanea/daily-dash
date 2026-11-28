import { route, body } from "@/lib/api";
import { tx, HttpError, nowIso } from "@/lib/db";

export const POST = route(async (req) => {
  const b = await body<{ email?: string; website?: string }>(req);
  if (b.website) return { ok: true }; // honeypot filled: treat as spam, store nothing
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Please enter a valid email address.");
  await tx((db) => {
    db.newsletter ??= [];
    if (!db.newsletter.some((s) => s.email === email)) db.newsletter.push({ email, createdAt: nowIso() });
  });
  return { ok: true };
});
