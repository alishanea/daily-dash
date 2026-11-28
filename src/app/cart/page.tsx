"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError, cartStore, inr, useApi, useCart } from "@/lib/client";
import AddressForm from "@/components/AddressForm";
import PriceBreakdown, { type Price } from "@/components/PriceBreakdown";

type Address = { id: string; label: string; address: string; deliveryInstructions: string; isDefault: boolean };
type Issue = { productId: string; kind: string; message: string; currentPrice?: number; availableQty?: number };
type Validation = { ok: boolean; blocking: string[]; issues: Issue[]; price: Price; onlinePaymentEnabled: boolean };

export default function CartPage() {
  const cart = useCart();
  const router = useRouter();
  const me = useApi<{ user: { role: string } | null }>("/api/auth/me");
  const signedIn = me.data?.user?.role === "customer";
  const addrs = useApi<{ addresses: Address[] }>(signedIn ? "/api/me/addresses" : null);
  const [addressId, setAddressId] = useState<string>("");
  const [adding, setAdding] = useState(false);
  const [method, setMethod] = useState<"COD" | "ONLINE">("COD");
  const [v, setV] = useState<Validation | null>(null);
  const [err, setErr] = useState("");
  const [placing, setPlacing] = useState(false);
  const idemKey = useRef<string>("");

  useEffect(() => {
    if (!addressId && addrs.data?.addresses.length) setAddressId((addrs.data.addresses.find((a) => a.isDefault) ?? addrs.data.addresses[0]).id);
  }, [addrs.data, addressId]);

  const lines = cart.lines.map((l) => ({ productId: l.productId, quantity: l.quantity, expectedPrice: l.price }));
  const linesKey = JSON.stringify(lines);

  const validate = useCallback(async () => {
    if (!signedIn || !addressId || !cart.merchantId || !cart.lines.length) { setV(null); return; }
    try {
      setErr("");
      setV(await api<Validation>("/api/checkout/validate", { body: { merchantId: cart.merchantId, lines: JSON.parse(linesKey), addressId, paymentMethod: method } }));
    } catch (e) { setErr((e as Error).message); }
  }, [signedIn, addressId, cart.merchantId, linesKey, method, cart.lines.length]);

  useEffect(() => { validate(); }, [validate]);
  // New idempotency key whenever the cart content changes; reused across retries of the same submission.
  useEffect(() => { idemKey.current = crypto.randomUUID(); }, [linesKey, addressId, method]);

  async function place() {
    setPlacing(true); setErr("");
    try {
      const r = await api<{ orderId: string }>("/api/orders", { body: { merchantId: cart.merchantId, lines, addressId, paymentMethod: method, idempotencyKey: idemKey.current } });
      cartStore.clear();
      router.push(`/orders/${r.orderId}`);
    } catch (e) {
      const ae = e as ApiError;
      if (ae.status === 409 && ae.data) setV({ ...(ae.data as Validation), ok: false, onlinePaymentEnabled: v?.onlinePaymentEnabled ?? false });
      setErr(ae.message);
      setPlacing(false);
    }
  }

  function acceptNewPrices() {
    v?.issues.filter((i) => i.kind === "price_changed" && i.currentPrice != null).forEach((i) => cartStore.updatePrice(i.productId, i.currentPrice!));
  }
  function fixStock() {
    v?.issues.forEach((i) => {
      if (i.kind === "unavailable") cartStore.setQty(i.productId, 0);
      if (i.kind === "insufficient_stock" && i.availableQty != null) cartStore.setQty(i.productId, i.availableQty);
    });
  }

  if (!cart.lines.length) {
    return (
      <div className="card stack" style={{ maxWidth: 520 }}>
        <h1>Your cart is empty</h1>
        <Link href="/" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Browse stores</Link>
      </div>
    );
  }

  const priceIssues = v?.issues.filter((i) => i.kind === "price_changed") ?? [];
  const stockIssues = v?.issues.filter((i) => i.kind === "unavailable" || i.kind === "insufficient_stock") ?? [];
  const staleIssues = v?.issues.filter((i) => i.kind === "stale") ?? [];

  return (
    <div className="layout-2">
      <div className="stack">
        <div className="card stack">
          <div className="row-flex between">
            <h2 style={{ margin: 0 }}>Cart · {cart.merchantName}</h2>
            <Link href={`/store/${cart.merchantId}`} className="small">Add more</Link>
          </div>
          {cart.lines.map((l) => (
            <div key={l.productId} className="row-flex" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <img src={l.image} alt="" style={{ width: 52, height: 52, objectFit: "cover", borderRadius: 8 }} />
              <div style={{ flex: 1, minWidth: 120 }}>
                <div style={{ fontWeight: 600 }}>{l.name}</div>
                <div className="muted small">{l.unit} · {inr(l.price)}</div>
              </div>
              <div className="qty">
                <button onClick={() => cartStore.setQty(l.productId, l.quantity - 1)} aria-label="Decrease">−</button>
                <span>{l.quantity}</span>
                <button onClick={() => cartStore.setQty(l.productId, Math.min(l.quantity + 1, l.maxQty))} aria-label="Increase">+</button>
              </div>
              <div style={{ width: 70 }} className="right price">{inr(l.price * l.quantity)}</div>
            </div>
          ))}
          <button className="btn btn-sm btn-danger" style={{ alignSelf: "flex-start" }} onClick={() => cartStore.clear()}>Clear cart</button>
        </div>

        {!signedIn ? (
          <div className="card stack">
            <h2>Sign in to check out</h2>
            <Link href="/login?next=/cart" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Sign in with mobile OTP</Link>
          </div>
        ) : (
          <div className="card stack">
            <h2>Delivery address</h2>
            {addrs.data?.addresses.map((a) => (
              <label key={a.id} className="row-flex" style={{ flexDirection: "row", fontWeight: 400, alignItems: "flex-start", cursor: "pointer" }}>
                <input type="radio" name="addr" checked={addressId === a.id} onChange={() => setAddressId(a.id)} style={{ width: "auto", minHeight: 0, marginTop: 4 }} />
                <span><b>{a.label}</b> — {a.address}{a.deliveryInstructions && <span className="muted small"><br />Note: {a.deliveryInstructions}</span>}</span>
              </label>
            ))}
            {adding || !addrs.data?.addresses.length ? (
              <AddressForm onSaved={(id) => { setAdding(false); setAddressId(id); addrs.reload(); }} onCancel={addrs.data?.addresses.length ? () => setAdding(false) : undefined} />
            ) : (
              <button className="btn btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAdding(true)}>+ Add new address</button>
            )}
          </div>
        )}
      </div>

      <div className="card stack" style={{ position: "sticky", top: 76 }}>
        <h2>Bill details</h2>
        {!signedIn && <p className="muted small">Sign in and pick an address to see delivery charges.</p>}
        {v?.blocking.map((b) => <p key={b} className="alert alert-bad">{b}</p>)}
        {stockIssues.length > 0 && (
          <div className="alert alert-bad stack">
            {stockIssues.map((i) => <div key={i.productId + i.kind}>{i.message}</div>)}
            <button className="btn btn-sm" onClick={fixStock}>Update cart to available quantities</button>
          </div>
        )}
        {priceIssues.length > 0 && (
          <div className="alert alert-warn stack">
            {priceIssues.map((i) => <div key={i.productId}>{i.message}</div>)}
            <button className="btn btn-sm" onClick={acceptNewPrices}>Accept new prices</button>
          </div>
        )}
        {staleIssues.length > 0 && <p className="alert alert-warn">This store&apos;s stock data is out of date. Please try again shortly.</p>}
        {v && <PriceBreakdown p={v.price} />}
        {signedIn && (
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
            <legend style={{ fontWeight: 600, marginBottom: 6 }}>Payment</legend>
            <label className="row-flex" style={{ flexDirection: "row", fontWeight: 400 }}>
              <input type="radio" checked={method === "COD"} onChange={() => setMethod("COD")} style={{ width: "auto", minHeight: 0 }} /> Cash on delivery
            </label>
            <label className="row-flex" style={{ flexDirection: "row", fontWeight: 400, opacity: v?.onlinePaymentEnabled ? 1 : 0.55 }}>
              <input type="radio" disabled={!v?.onlinePaymentEnabled} checked={method === "ONLINE"} onChange={() => setMethod("ONLINE")} style={{ width: "auto", minHeight: 0 }} />
              Pay online {!v?.onlinePaymentEnabled && <span className="muted small">(coming soon)</span>}
            </label>
          </fieldset>
        )}
        {err && !v?.blocking.length && !v?.issues.length && <p className="alert alert-bad">{err}</p>}
        <button className="btn btn-primary btn-block" disabled={!signedIn || !v?.ok || placing} onClick={place}>
          {placing ? "Placing order…" : v ? `Place order · ${inr(v.price.customerTotal)}` : "Place order"}
        </button>
        <p className="muted small">Your order is confirmed once the store accepts it. You can cancel until the store starts preparing.</p>
      </div>
    </div>
  );
}
