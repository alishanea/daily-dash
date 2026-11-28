import { route, body, str } from "@/lib/api";
import { verifyOtp } from "@/lib/auth";

export const POST = route(async (req) => {
  const b = await body<{ phone: string; code: string; name?: string }>(req);
  const u = await verifyOtp(str(b.phone, "phone", 20), str(b.code, "code", 10), typeof b.name === "string" ? b.name.slice(0, 60) : undefined);
  return { user: { id: u.id, name: u.name, role: u.role } };
});
