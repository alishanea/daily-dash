import { route, body, str } from "@/lib/api";
import { verifyOtp } from "@/lib/auth";
import { HttpError } from "@/lib/db";

export const POST = route(async (req) => {
  const b = await body<{ phone: string; code: string; name?: string; email?: string }>(req);
  const email = typeof b.email === "string" ? b.email.trim().slice(0, 120) : "";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address");
  const u = await verifyOtp(str(b.phone, "phone", 20), str(b.code, "code", 10), typeof b.name === "string" ? b.name.slice(0, 60) : undefined, email || undefined);
  return { user: { id: u.id, name: u.name, role: u.role } };
});
