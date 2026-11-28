"use client";
import Link from "next/link";
import { useState } from "react";
import Icon from "./Icon";
import { api, fmtTime, inr, STATUS_LABEL, useApi } from "@/lib/client";

type Item = { id: string; nameSnapshot: string; unit: string; quantity: number; unitPrice: number; lineTotal: number };
type Order = {
  id: string; status: string; paymentMethod: string; paymentStatus: string; createdAt: string; note?: string; rejectReason?: string; deliveryOtp?: string;
  merchant: { name: string; type: string };
  addressSnapshot: { label: string; name?: string; address: string; phone?: string; deliveryInstructions: string };
  priceSnapshot: { itemSubtotal: number; itemDiscount: number; taxAmount: number; customerTotal: number };
  delivery: { riderName?: string; riderPhone?: string } | null;
  items: Item[];
  events: { id: string; toStatus: string; timestamp: string }[];
};
type Data = { order: Order; support: { phone: string; whatsapp: string } };

const CANCELLABLE = ["PENDING_VALIDATION", "PENDING_MERCHANT", "CONFIRMED"];
const FAILED = ["REJECTED", "CANCELLED", "EXPIRED", "FAILED", "RETURNED"];

export function statusClass(s: string) {
  if (FAILED.includes(s)) return "status status--bad";
  if (["PENDING_VALIDATION", "PENDING_MERCHANT", "CANCEL_REQUESTED", "DELIVERY_EXCEPTION"].includes(s)) return "status status--warn";
  return "status";
}

export default function OrderView({ id }: { id: string }) {
  const { data, error, reload } = useApi<Data>(`/api/orders/${encodeURIComponent(id)}`, 10000);
  const [err, setErr] = useState("");
  if (error) return <div className="empty"><h1>Order not found</h1><p>{error.status === 401 ? "Log in to see your orders." : "We couldn't find this order on your account."}</p><Link className="btn" href={error.status === 401 ? `/login?return_to=/orders/${id}` : "/account"}>{error.status === 401 ? "Log in" : "Your orders"}</Link></div>;
  if (!data) return <p className="muted" style={{ padding: "40px 0" }}>Loading your order…</p>;
  const o = data.order;
  const food = o.merchant.type === "restaurant";
  const steps = [
    ["Order placed", ["PENDING_VALIDATION", "PENDING_MERCHANT"]],
    ["Confirmed", ["CONFIRMED"]],
    [food ? "Cooking" : "Packing", ["PREPARING", "READY_FOR_PICKUP", "RIDER_ASSIGNED", "CANCEL_REQUESTED"]],
    ["Out for delivery", ["PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERY_EXCEPTION"]],
    ["Delivered", ["DELIVERED", "CLOSED"]],
  ] as const;
  const at = steps.findIndex(([, s]) => (s as readonly string[]).includes(o.status));
  const failed = FAILED.includes(o.status);
  const done = ["DELIVERED", "CLOSED"].includes(o.status);

  async function cancel() {
    if (!confirm("Cancel this order?")) return;
    try { await api(`/api/orders/${o.id}/cancel`, { body: { reason: "Cancelled by customer" } }); reload(); } catch (x) { setErr((x as Error).message); }
  }

  return (
    <div className="stack">
      <Link className="back" href="/account"><Icon name="back" size={16} />Your orders</Link>
      <div className="spread">
        <div>
          <h1 style={{ fontSize: "1.5rem" }}>Order {o.id}</h1>
          <p className="small muted">{o.merchant.name} · {fmtTime(o.createdAt)}</p>
        </div>
        <span className={statusClass(o.status)}>{STATUS_LABEL[o.status] ?? o.status}</span>
      </div>

      {o.status === "PENDING_MERCHANT" && <p className="alert alert--info small">Waiting for {o.merchant.name} to confirm. This page updates by itself.</p>}
      {o.status === "REJECTED" && <p className="alert small">The shop couldn&apos;t accept this order{o.rejectReason ? `: ${o.rejectReason}` : ""}. You won&apos;t be charged.</p>}
      {o.status === "EXPIRED" && <p className="alert small">The shop didn&apos;t respond in time, so this order was cancelled. You won&apos;t be charged.</p>}
      {o.status === "CANCELLED" && <p className="alert small">This order was cancelled.</p>}
      {o.status === "DELIVERY_EXCEPTION" && <p className="alert small">There&apos;s a problem with the delivery. Our team is on it and may call you.</p>}

      {!failed && (
        <section className="card">
          <ol className="steps">
            {steps.map(([label], i) => (
              <li key={label} className={i < at || done ? "done" : i === at ? "now" : ""}><i /><span style={{ fontWeight: i === at ? 700 : 500 }}>{label}</span></li>
            ))}
          </ol>
          {o.deliveryOtp && !done && (
            <div className="card card--soft" style={{ marginTop: 4 }}>
              <p className="small">Share this code with your rider when your order arrives</p>
              <p className="otp">{o.deliveryOtp}</p>
            </div>
          )}
          {o.delivery?.riderName && <p className="small" style={{ marginTop: 10 }}><b>Rider:</b> {o.delivery.riderName} {o.delivery.riderPhone && <a className="link" href={`tel:${o.delivery.riderPhone}`}>· Call</a>}</p>}
        </section>
      )}

      <section className="card">
        <h3 style={{ marginBottom: 8 }}>Items</h3>
        {o.items.map((i) => (
          <div key={i.id} className="sum-row small"><span>{i.quantity} × {i.nameSnapshot}{i.unit ? ` (${i.unit})` : ""}</span><span>{inr(i.lineTotal)}</span></div>
        ))}
        {o.note && <p className="xs muted" style={{ marginTop: 8 }}>Note: {o.note}</p>}
        <div className="sum-row" style={{ marginTop: 8 }}><span>Item total (MRP)</span><span>{inr(o.priceSnapshot.itemSubtotal)}</span></div>
        {o.priceSnapshot.itemDiscount > 0 && <div className="sum-row sum-row--save"><span>Discount</span><span>−{inr(o.priceSnapshot.itemDiscount)}</span></div>}
        <div className="sum-row"><span>Delivery</span><span>Free</span></div>
        <div className="sum-row sum-row--total"><span>{o.paymentMethod === "COD" && !done && !failed ? "To pay on delivery" : "Total"}</span><span>{inr(o.priceSnapshot.customerTotal)}</span></div>
        <p className="xs muted">Cash on delivery{o.priceSnapshot.taxAmount > 0 ? ` · includes ${inr(o.priceSnapshot.taxAmount)} GST` : ""}</p>
      </section>

      <section className="card">
        <h3 style={{ marginBottom: 6 }}>Delivering to</h3>
        <span className="addr__type">{o.addressSnapshot.label}</span>
        {o.addressSnapshot.name && <p className="addr__name">{o.addressSnapshot.name}</p>}
        <p className="addr__text">{o.addressSnapshot.address}</p>
        {o.addressSnapshot.deliveryInstructions && <p className="addr__text">{o.addressSnapshot.deliveryInstructions}</p>}
      </section>

      {CANCELLABLE.includes(o.status) && <button className="btn btn--ghost" onClick={cancel}>Cancel order</button>}
      {err && <p className="alert" role="alert">{err}</p>}

      <section className="card card--soft">
        <h3 style={{ marginBottom: 8 }}>Need help with this order?</h3>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <a className="btn btn--ghost btn--sm" href={`tel:${data.support.phone.replace(/\s/g, "")}`}>Call support</a>
          <a className="btn btn--ghost btn--sm" href={`https://wa.me/${data.support.whatsapp}?text=${encodeURIComponent(`Help with order ${o.id}`)}`} target="_blank" rel="noreferrer">WhatsApp us</a>
        </div>
      </section>
    </div>
  );
}
