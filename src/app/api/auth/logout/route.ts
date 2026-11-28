import { route } from "@/lib/api";
import { logout } from "@/lib/auth";

export const POST = route(async () => {
  await logout();
  return { ok: true };
});
