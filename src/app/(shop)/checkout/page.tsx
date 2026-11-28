import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentUser } from "@/lib/auth";
import CheckoutView from "@/components/shop/CheckoutView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout | DailyDash" };

/** Logged-out shoppers can never reach checkout directly: they go to login, then the address step. */
export default async function CheckoutPage() {
  const u = await currentUser();
  if (!u) redirect("/login?return_to=%2Fdelivery-address");
  if (u.role !== "customer") redirect("/");
  return (
    <div className="narrow has-cta">
      <Suspense fallback={<div style={{ minHeight: 360 }} />}>
        <CheckoutView phone={u.phone} />
      </Suspense>
    </div>
  );
}
