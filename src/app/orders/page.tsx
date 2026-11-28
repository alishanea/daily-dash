"use client";
import Link from "next/link";
import { useApi, inr, fmtTime } from "@/lib/client";
import { StatusPill } from "@/components/OrderBits";

type O = { id: string; status: string; total: number; createdAt: string; merchant: string; itemCount: number };

export default function Orders() {
  const { data, error } = useApi<{ orders: O[] }>("/api/me/orders", 15000);
  if (error?.status === 401) return <p>Please <Link href="/login?next=/orders">sign in</Link> to see your orders.</p>;
  if (error) return <p className="alert alert-bad">{error.message}</p>;
  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <h1>Your orders</h1>
      {data && !data.orders.length && <p className="muted">No orders yet. <Link href="/">Start shopping</Link></p>}
      {data?.orders.map((o) => (
        <Link key={o.id} href={`/orders/${o.id}`} className="card row-flex between" style={{ textDecoration: "none" }}>
          <div>
            <b>{o.merchant}</b> <span className="muted small">· {o.id}</span>
            <div className="muted small">{fmtTime(o.createdAt)} · {o.itemCount} item(s) · {inr(o.total)}</div>
          </div>
          <StatusPill s={o.status} />
        </Link>
      ))}
    </div>
  );
}
