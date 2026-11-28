import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AddressBook from "@/components/shop/AddressBook";

export const dynamic = "force-dynamic";
export const metadata = { title: "Select delivery address | DailyDash" };

export default async function DeliveryAddressPage({ searchParams }: { searchParams: Promise<{ manage?: string }> }) {
  const manage = (await searchParams).manage === "1";
  const u = await currentUser();
  if (!u) redirect(`/login?return_to=${encodeURIComponent(manage ? "/delivery-address?manage=1" : "/delivery-address")}`);
  if (u.role !== "customer") redirect("/");
  return (
    <div className="narrow has-cta">
      <AddressBook mode={manage ? "manage" : "checkout"} defaultName={u.name === "Customer" ? "" : u.name} defaultPhone={u.phone} />
    </div>
  );
}
