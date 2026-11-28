import { route, body, str } from "@/lib/api";
import { requestOtp } from "@/lib/auth";

export const POST = route(async (req) => {
  const b = await body<{ phone: string }>(req);
  return requestOtp(str(b.phone, "phone", 20));
});
