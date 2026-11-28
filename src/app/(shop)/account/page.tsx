import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AccountView from "@/components/shop/AccountView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your account | DailyDash" };

export default async function AccountPage() {
  const u = await currentUser();
  if (!u) redirect("/login?return_to=%2Faccount");
  if (u.role === "admin") redirect("/admin");
  if (u.role === "rider") redirect("/rider");
  if (u.role !== "customer") redirect("/merchant");
  return <div className="narrow"><AccountView user={{ name: u.name, phone: u.phone, email: u.email ?? "" }} /></div>;
}
