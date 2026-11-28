"use client";
import Link from "next/link";
import { useApi } from "@/lib/client";

type M = { id: string; name: string; type: string; address: string; image: string; open: boolean; reason?: string; minOrderValue: number; hours: { open: string; close: string } };

export default function Home() {
  const { data, loading } = useApi<{ merchants: M[] }>("/api/merchants");
  return (
    <>
      <section className="hero">
        <img src="/images/hero_delivery.jpg" alt="" />
        <div className="hero-body">
          <h1>Groceries and food from Kelakam, delivered</h1>
          <p>Order from your neighbourhood supermarket or restaurant. Clear prices, no surprises.</p>
        </div>
      </section>
      <h2>Choose where to order from</h2>
      <p className="muted small">Each order comes from one store, so supermarket and restaurant items need separate orders.</p>
      {loading && <p className="muted">Loading stores…</p>}
      <div className="grid grid-2">
        {data?.merchants.map((m) => (
          <Link key={m.id} href={`/store/${m.id}`} className="card merchant-card">
            <img src={m.image} alt="" />
            <div className="body">
              <div className="row-flex between">
                <h3 style={{ margin: 0 }}>{m.name}</h3>
                <span className={`pill ${m.open ? "pill-ok" : "pill-bad"}`}>{m.open ? "Open" : "Closed"}</span>
              </div>
              <div className="muted small">{m.type === "supermarket" ? "Supermarket · groceries & daily needs" : "Restaurant · prepared food"}</div>
              <div className="muted small">{m.address} · Min. order ₹{m.minOrderValue}</div>
              {!m.open && m.reason && <div className="small" style={{ color: "var(--danger)" }}>{m.reason}</div>}
            </div>
          </Link>
        ))}
      </div>
      <div className="grid grid-2" style={{ marginTop: 22 }}>
        <div className="card row-flex"><img src="/images/promo_fast_delivery.jpg" alt="" style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 10 }} /><div><b>Local riders</b><div className="muted small">Delivered within Kelakam and nearby areas.</div></div></div>
        <div className="card row-flex"><img src="/images/promo_super_saver.jpg" alt="" style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 10 }} /><div><b>Prices from the store</b><div className="muted small">Catalogue synced from the merchant&apos;s own billing system.</div></div></div>
      </div>
    </>
  );
}
