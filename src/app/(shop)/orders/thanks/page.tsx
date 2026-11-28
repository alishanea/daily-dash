import Link from "next/link";
import { redirect } from "next/navigation";
import Icon from "@/components/shop/Icon";
import { currentUser } from "@/lib/auth";
import { read } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Order placed | DailyDash" };

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const u = await currentUser();
  if (!u) redirect("/login");
  const ids = ((await searchParams).ids ?? "").split(",").filter(Boolean).slice(0, 10);
  const db = read();
  const orders = db.orders.filter((o) => ids.includes(o.id) && o.customerId === u.id);
  if (!orders.length) redirect("/account");
  const total = orders.reduce((s, o) => s + o.priceSnapshot.customerTotal, 0);
  const wa = `https://wa.me/${db.supportContact.whatsapp}?text=${encodeURIComponent(`Hi DailyDash, please send me updates for my order ${orders.map((o) => o.id).join(", ")}`)}`;

  return (
    <div className="narrow">
      <div className="thanks">
        <span className="thanks__icon"><Icon name="check" size={40} stroke={2.4} /></span>
        <h1>Order placed!</h1>
        <p className="muted">Thank you{u.name && u.name !== "Customer" ? `, ${u.name}` : ""}. Keep <b>₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</b> ready to pay in cash on delivery.</p>
      </div>
      <div className="olist">
        {orders.map((o) => {
          const m = db.merchants.find((x) => x.id === o.merchantId);
          return (
            <Link key={o.id} href={`/orders/${o.id}`} className="card ocard">
              <div><b>Order {o.id}</b><p className="small muted">{m?.name}</p></div>
              <span className="link small">Track →</span>
            </Link>
          );
        })}
      </div>
      <div className="stack" style={{ marginTop: 18 }}>
        <a className="btn btn--block btn--ghost" href={wa} target="_blank" rel="noreferrer">Get my order on WhatsApp</a>
        <Link className="btn btn--block" href="/">Continue shopping</Link>
      </div>
    </div>
  );
}
