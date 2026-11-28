"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { cartCount, cartStore, cartTotal, inr, useApi, useCart, type CartLine } from "@/lib/client";

type Me = { user: { role: string } | null };

export function groupLines(lines: CartLine[]) {
  const groups = new Map<string, { name: string; lines: CartLine[] }>();
  for (const l of lines) {
    const g = groups.get(l.merchantId) ?? { name: l.merchantName, lines: [] };
    g.lines.push(l);
    groups.set(l.merchantId, g);
  }
  return [...groups.entries()];
}

export default function CartView() {
  const cart = useCart();
  const router = useRouter();
  const { data: me } = useApi<Me>("/api/auth/me");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div style={{ minHeight: 320 }} />;

  if (!cart.lines.length) {
    return (
      <div className="empty" style={{ paddingTop: 56 }}>
        <span className="empty__icon"><Icon name="bag" size={30} /></span>
        <h1>Your cart is empty</h1>
        <p>Browse the shop and add what you love. It will wait for you here.</p>
        <Link className="btn" href="/" style={{ minWidth: 180 }}>Start shopping</Link>
        {!me?.user && <p className="small">Have an account? <Link className="link" href="/login?return_to=/cart">Sign in</Link> to check out faster</p>}
      </div>
    );
  }

  const total = cartTotal(cart);
  const mrp = cart.lines.reduce((s, l) => s + l.mrp * l.quantity, 0);
  const save = mrp - total;
  const checkout = () => router.push(me?.user ? "/delivery-address" : "/login?return_to=/delivery-address");

  return (
    <div className="cart has-cta">
      <div className="stack">
        <div className="spread">
          <h1 style={{ fontSize: "1.5rem" }}>Your cart</h1>
          <span className="muted small">{cartCount(cart)} {cartCount(cart) === 1 ? "item" : "items"}</span>
        </div>
        {groupLines(cart.lines).map(([mid, g]) => (
          <div className="card cart__group" key={mid}>
            <div className="cart__ghead"><Icon name="store" size={20} />{g.name}</div>
            {g.lines.map((l) => (
              <div className="line" key={l.productId}>
                <Link href={`/products/${l.handle}`}><img src={l.image} alt="" /></Link>
                <div>
                  <Link href={`/products/${l.handle}`} className="line__title">{l.title}</Link>
                  <div className="line__meta">{l.variant ? `${l.variant} · ` : ""}{inr(l.price)}{l.mrp > l.price && <> · <s>{inr(l.mrp)}</s></>}</div>
                  <button className="xs muted" style={{ background: "none", border: 0, padding: 0, marginTop: 4, textDecoration: "underline" }} onClick={() => cartStore.setQty(l.productId, 0)}>Remove</button>
                </div>
                <div className="line__right">
                  <span className="stepper">
                    <button aria-label={`Remove one ${l.title}`} onClick={() => cartStore.setQty(l.productId, l.quantity - 1)}>−</button>
                    <span>{l.quantity}</span>
                    <button aria-label={`Add one more ${l.title}`} disabled={l.quantity >= l.maxQty} onClick={() => cartStore.setQty(l.productId, l.quantity + 1)}>+</button>
                  </span>
                  <b>{inr(l.price * l.quantity)}</b>
                </div>
              </div>
            ))}
          </div>
        ))}
        <label className="field">
          Order note <small>(optional)</small>
          <textarea value={cart.note} onChange={(e) => cartStore.setNote(e.target.value)} placeholder="e.g. Less spicy, ring the bell twice" maxLength={500} />
        </label>
      </div>

      <aside className="card summary">
        <h2 style={{ fontSize: "1.125rem", marginBottom: 10 }}>Bill details</h2>
        <div className="sum-row"><span>Item total (MRP)</span><span>{inr(mrp)}</span></div>
        {save > 0 && <div className="sum-row sum-row--save"><span>Discount</span><span>−{inr(save)}</span></div>}
        <div className="sum-row sum-row--total"><span>Total</span><span>{inr(total)}</span></div>
        <p className="xs muted" style={{ marginTop: 6 }}>Prices include taxes. Pay with cash on delivery.</p>
        {save > 0 && <p className="alert alert--ok small" style={{ marginTop: 12 }}>You save {inr(save)} on this order</p>}
        <div className="summary__cta">
          <button className="btn btn--block" onClick={checkout}>Check out · {inr(total)}</button>
        </div>
      </aside>
    </div>
  );
}
