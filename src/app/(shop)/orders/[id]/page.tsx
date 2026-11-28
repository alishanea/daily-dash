import OrderView from "@/components/shop/OrderView";

export const metadata = { title: "Your order | DailyDash" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <div className="narrow"><OrderView id={id} /></div>;
}
