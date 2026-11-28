import { route } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { read } from "@/lib/db";

export const GET = route(async () => {
  const u = await currentUser();
  return {
    user: u ? { id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role, merchantId: u.merchantId } : null,
    support: read().supportContact,
  };
});
