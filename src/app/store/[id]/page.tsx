"use client";
import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useApi, useCart, cartStore, inr, fmtTime } from "@/lib/client";

type P = { id: string; name: string; description: string; categoryId: string; unit: string; image: string; price: number; mrp: number; availability: "available" | "low" | "unavailable" | "stale"; maxQty: number };
type Data = {
  merchant: { id: string; name: string; type: string; address: string; open: boolean; reason?: string; minOrderValue: number; hours: { open: string; close: string } };
  stale: boolean; lastSyncAt: string | null;
  categories: { id: string; name: string }[];
  products: P[];
};

const AVAIL: Record<P["availability"], [string, string]> = {
  available: ["In stock", "pill-ok"],
  low: ["Few left", "pill-warn"],
  unavailable: ["Unavailable", "pill-bad"],
  stale: ["Availability unconfirmed", "pill-warn"],
};

export default function Store({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error } = useApi<Data>(`/api/merchants/${id}/catalogue`, 30000);
  const cart = useCart();
  const [cat, setCat] = useState<string>("all");
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<P | null>(null);
  const [conflict, setConflict] = useState<P | null>(null);

  const list = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data.products.filter((p) => (cat === "all" || p.categoryId === cat) && (!term || p.name.toLowerCase().includes(term) || p.description.toLowerCase().includes(term)));
  }, [data, cat, q]);

  if (error) return <p className="alert alert-bad">{error.message}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  const m = data.merchant;
  const canBuy = (p: P) => m.open && (p.availability === "available" || p.availability === "low");
  const qtyOf = (pid: string) => (cart.merchantId === m.id ? cart.lines.find((l) => l.productId === pid)?.quantity ?? 0 : 0);

  function add(p: P) {
    const r = cartStore.add({ id: m.id, name: m.name }, { productId: p.id, name: p.name, unit: p.unit, price: p.price, mrp: p.mrp, image: p.image, maxQty: p.maxQty });
    if (r === "conflict") setConflict(p);
  }

  return (
    <>
      <div className="row-flex between" style={{ marginBottom: 12 }}>
        <div>
          <Link href="/" className="small muted">← All stores</Link>
          <h1 style={{ marginTop: 6 }}>{m.name}</h1>
          <div className="muted small">{m.address} · Hours {m.hours.open}–{m.hours.close} · Min. order ₹{m.minOrderValue}</div>
        </div>
        {cart.merchantId === m.id && cart.lines.length > 0 && <Link href="/cart" className="btn btn-primary">View cart ({cart.lines.reduce((s, l) => s + l.quantity, 0)})</Link>}
      </div>
      {!m.open && <p className="alert alert-bad">{m.reason ?? "Not accepting orders right now"}. You can browse, but checkout is unavailable.</p>}
      {data.stale && <p className="alert alert-warn">Stock information from this store is out of date (last update {fmtTime(data.lastSyncAt)}). Items can&apos;t be ordered until it refreshes.</p>}

      <input type="search" placeholder={`Search ${m.type === "restaurant" ? "menu" : "products"}…`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" style={{ marginBottom: 12 }} />
      <div className="tabs" role="tablist">
        <button className={`tab ${cat === "all" ? "active" : ""}`} onClick={() => setCat("all")}>All</button>
        {data.categories.map((c) => (
          <button key={c.id} className={`tab ${cat === c.id ? "active" : ""}`} onClick={() => setCat(c.id)}>{c.name}</button>
        ))}
      </div>

      {list.length === 0 && <p className="muted">No items match.</p>}
      <div className="grid grid-products">
        {list.map((p) => {
          const qty = qtyOf(p.id);
          const [label, tone] = AVAIL[p.availability];
          return (
            <div key={p.id} className="card product">
              <button onClick={() => setDetail(p)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", textAlign: "left", color: "inherit", font: "inherit" }}>
                <img src={p.image} alt={p.name} loading="lazy" />
                <div className="name" style={{ marginTop: 6 }}>{p.name}</div>
              </button>
              <div className="muted small">{p.unit}</div>
              <div><span className="price">{inr(p.price)}</span>{p.mrp > p.price && <span className="mrp">{inr(p.mrp)}</span>}</div>
              <span className={`pill ${tone}`} style={{ alignSelf: "flex-start" }}>{label}</span>
              <div className="spacer" />
              {qty > 0 ? (
                <div className="qty" aria-label={`Quantity of ${p.name}`}>
                  <button onClick={() => cartStore.setQty(p.id, qty - 1)} aria-label="Decrease">−</button>
                  <span>{qty}</span>
                  <button onClick={() => cartStore.setQty(p.id, Math.min(qty + 1, p.maxQty))} disabled={qty >= p.maxQty} aria-label="Increase">+</button>
                </div>
              ) : (
                <button className="btn btn-primary btn-sm" disabled={!canBuy(p)} onClick={() => add(p)}>Add</button>
              )}
            </div>
          );
        })}
      </div>

      {detail && (
        <div className="modal-bg" onClick={() => setDetail(null)}>
          <div className="card modal stack" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={detail.name}>
            <img src={detail.image} alt={detail.name} style={{ borderRadius: 10, maxHeight: 260, objectFit: "cover" }} />
            <h2>{detail.name}</h2>
            <div className="muted">{detail.unit}</div>
            {detail.description && <p>{detail.description}</p>}
            <div><span className="price">{inr(detail.price)}</span>{detail.mrp > detail.price && <span className="mrp">MRP {inr(detail.mrp)}</span>}</div>
            <span className={`pill ${AVAIL[detail.availability][1]}`} style={{ alignSelf: "flex-start" }}>{AVAIL[detail.availability][0]}</span>
            <div className="row-flex">
              <button className="btn btn-primary" disabled={!canBuy(detail)} onClick={() => { add(detail); setDetail(null); }}>Add to cart</button>
              <button className="btn" onClick={() => setDetail(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {conflict && (
        <div className="modal-bg">
          <div className="card modal stack" role="alertdialog" aria-label="Cart has items from another store">
            <h2>Start a new cart?</h2>
            <p>Your cart has items from <b>{cart.merchantName}</b>. Each order can only come from one store. Clear it and add <b>{conflict.name}</b> from {m.name}?</p>
            <div className="row-flex">
              <button className="btn btn-primary" onClick={() => { cartStore.clear(); add(conflict); setConflict(null); }}>Clear cart & add</button>
              <button className="btn" onClick={() => setConflict(null)}>Keep current cart</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
