"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "./Icon";
import type { SavedAddress } from "./AddressSheet";
import { groupLines } from "./CartView";
import { api, ApiError, cartStore, inr, useCart } from "@/lib/client";

type Issue = { productId: string; kind: string; message: string; currentPrice?: number; availableQty?: number };
type Part = { merchantId: string; merchantName: string; ok: boolean; blocking: string[]; issues: Issue[]; price: { customerTotal: number; itemSubtotal: number; itemDiscount: number; taxAmount: number } };
type Preview = { ok: boolean; parts: Part[]; total: number; mrpTotal: number; savings: number; tax: number };

function newKey() {
  return `ck_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export default function CheckoutView({ phone }: { phone: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const cart = useCart();
  const [mounted, setMounted] = useState(false);
  const [address, setAddress] = useState<SavedAddress | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [err, setErr] = useState("");
  const [placing, setPlacing] = useState(false);
  useEffect(() => setMounted(true), []);

  // One key per checkout attempt, so a double tap or retry never creates two orders.
  const key = useMemo(() => {
    if (typeof window === "undefined") return "";
    try {
      const k = sessionStorage.getItem("dd_ck") || newKey();
      sessionStorage.setItem("dd_ck", k);
      return k;
    } catch { return newKey(); }
  }, []);

  const lines = useMemo(() => cart.lines.map((l) => ({ productId: l.productId, quantity: l.quantity, expectedPrice: l.price })), [cart.lines]);

  useEffect(() => {
    if (!mounted) return;
    (async () => {
      try {
        const r = await api<{ addresses: SavedAddress[] }>("/api/me/addresses");
        const want = params.get("address");
        const a = r.addresses.find((x) => x.id === want) ?? r.addresses.find((x) => x.isDefault) ?? null;
        if (!a) return router.replace("/delivery-address");
        setAddress(a);
      } catch (x) { setErr((x as Error).message); }
    })();
  }, [mounted]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!address || !lines.length) return;
    api<Preview>("/api/checkout", { body: { lines, addressId: address.id } })
      .then((p) => { setPreview(p); setErr(""); })
      .catch((x) => setErr((x as Error).message));
  }, [address, lines]);

  function applyFixes() {
    for (const part of preview?.parts ?? []) {
      for (const i of part.issues) {
        if (i.kind === "price_changed" && i.currentPrice != null) cartStore.updatePrice(i.productId, i.currentPrice);
        if (i.kind === "unavailable") cartStore.setQty(i.productId, 0);
        if (i.kind === "insufficient_stock" && i.availableQty != null) cartStore.setQty(i.productId, i.availableQty);
      }
    }
  }

  async function place() {
    if (!address) return;
    setPlacing(true);
    setErr("");
    try {
      const r = await api<{ orderIds: string[] }>("/api/checkout", { body: { lines, addressId: address.id, idempotencyKey: key, note: cart.note, place: true } });
      cartStore.clear();
      try { sessionStorage.removeItem("dd_ck"); } catch { /* ignore */ }
      router.replace(`/orders/thanks?ids=${r.orderIds.join(",")}`);
    } catch (x) {
      const e = x as ApiError;
      setErr(e.status === 409 ? "Some items changed. Check the notes below, then place the order again." : e.message);
      const d = e.data as { issues?: Issue[] } | undefined;
      if (d) api<Preview>("/api/checkout", { body: { lines, addressId: address.id } }).then(setPreview).catch(() => {});
      setPlacing(false);
    }
  }

  if (!mounted) return <div style={{ minHeight: 360 }} />;
  if (!cart.lines.length) {
    return (
      <div className="empty">
        <h1>Your cart is empty</h1>
        <p>Add something to your cart to check out.</p>
        <Link className="btn" href="/">Start shopping</Link>
      </div>
    );
  }

  const issues = preview?.parts.flatMap((p) => [...p.blocking.map((m) => ({ message: m })), ...p.issues]) ?? [];

  return (
    <>
      <Link className="back" href="/delivery-address"><Icon name="back" size={16} />Back to addresses</Link>
      <h1 style={{ fontSize: "1.5rem", marginBottom: 14 }}>Checkout</h1>
      <div className="stack">
        <section className="card">
          <div className="spread"><h3>Contact</h3></div>
          <p className="small" style={{ marginTop: 6 }}>{phone.startsWith("+") ? phone : `+91 ${phone}`}</p>
        </section>

        <section className="card">
          <div className="spread"><h3>Delivery address</h3><Link className="link small" href="/delivery-address">Change</Link></div>
          {address ? (
            <div style={{ marginTop: 8 }}>
              <span className="addr__type">{address.label}</span>
              <p className="addr__name">{address.name}</p>
              <p className="addr__text">{address.address}</p>
              {address.phone && <p className="addr__text">{address.phone}</p>}
            </div>
          ) : <p className="muted small" style={{ marginTop: 8 }}>Loading…</p>}
        </section>

        <section className="card">
          <h3 style={{ marginBottom: 6 }}>Your items</h3>
          {groupLines(cart.lines).map(([mid, g]) => (
            <div key={mid} style={{ marginTop: 10 }}>
              <p className="small" style={{ fontWeight: 700, color: "var(--dd-primary)", display: "flex", gap: 6, alignItems: "center" }}><Icon name="store" size={16} />{g.name}</p>
              {g.lines.map((l) => (
                <div key={l.productId} className="sum-row small">
                  <span>{l.quantity} × {l.title}{l.variant ? ` (${l.variant})` : ""}</span>
                  <span>{inr(l.price * l.quantity)}</span>
                </div>
              ))}
            </div>
          ))}
          {cart.note && <p className="xs muted" style={{ marginTop: 10 }}>Note: {cart.note}</p>}
          {(preview?.parts.length ?? 0) > 1 && <p className="alert alert--info xs" style={{ marginTop: 12 }}>Your items come from {preview!.parts.length} shops, so they arrive as {preview!.parts.length} separate orders.</p>}
        </section>

        <section className="card">
          <h3 style={{ marginBottom: 10 }}>Payment</h3>
          <label className="addr is-on" style={{ cursor: "default" }}>
            <input type="radio" checked readOnly />
            <span><span className="addr__name" style={{ display: "block" }}>Cash on delivery</span><span className="addr__text">Pay in cash when your order arrives.</span></span>
          </label>
          <p className="xs muted" style={{ marginTop: 8 }}>Online payment (UPI, cards) is coming soon.</p>
        </section>

        <section className="card">
          <h3 style={{ marginBottom: 8 }}>Bill details</h3>
          {preview ? (
            <>
              <div className="sum-row"><span>Item total (MRP)</span><span>{inr(preview.mrpTotal)}</span></div>
              {preview.savings > 0 && <div className="sum-row sum-row--save"><span>Discount</span><span>−{inr(preview.savings)}</span></div>}
              <div className="sum-row"><span>Delivery</span><span style={{ color: "var(--dd-sale)", fontWeight: 650 }}>Free</span></div>
              <div className="sum-row sum-row--total"><span>To pay</span><span>{inr(preview.total)}</span></div>
              {preview.tax > 0 && <p className="xs muted">Includes {inr(preview.tax)} GST</p>}
            </>
          ) : <p className="muted small">Calculating…</p>}
        </section>

        {issues.length > 0 && (
          <div className="alert" role="alert">
            <ul style={{ margin: 0, paddingLeft: 18 }}>{issues.map((i, n) => <li key={n}>{i.message}</li>)}</ul>
            {preview?.parts.some((p) => p.issues.length) && <button className="btn btn--sm btn--ghost" style={{ marginTop: 8 }} onClick={applyFixes}>Update my cart</button>}
          </div>
        )}
        {err && <p className="alert" role="alert">{err}</p>}
      </div>

      <div className="ctabar">
        <button className="btn btn--block" disabled={!preview?.ok || placing} onClick={place}>
          {placing ? "Placing your order…" : preview ? `Place order · ${inr(preview.total)}` : "Place order"}
        </button>
      </div>
    </>
  );
}
