"use client";
import { use, useState } from "react";
import Link from "next/link";
import { api, useApi, STATUS_LABEL, inr } from "@/lib/client";
import { StatusPill, Timeline, Items, type Ev, type Item } from "@/components/OrderBits";
import PriceBreakdown, { type Price } from "@/components/PriceBreakdown";

type Order = {
  id: string; status: string; paymentStatus: string; paymentMethod: string; deliveryOtp?: string; rejectReason?: string; cancelReason?: string;
  priceSnapshot: Price; merchant: { name: string; address: string }; addressSnapshot: { address: string; deliveryInstructions: string };
  delivery: { riderName?: string; riderPhone?: string; status: string } | null; items: Item[]; events: Ev[]; integrationState: string;
};

const STEPS = ["PENDING_MERCHANT", "CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED"];
const CANCELLABLE = ["PENDING_VALIDATION", "PENDING_MERCHANT", "CONFIRMED"];

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, reload } = useApi<{ order: Order; support: { phone: string; whatsapp: string; email: string } }>(`/api/orders/${id}`, 8000);
  const [err, setErr] = useState("");
  if (error) return <p className="alert alert-bad">{error.status === 401 ? <>Please <Link href={`/login?next=/orders/${id}`}>sign in</Link>.</> : error.message}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  const o = data.order;
  const step = STEPS.indexOf(o.status === "RIDER_ASSIGNED" ? "READY_FOR_PICKUP" : o.status === "CLOSED" ? "DELIVERED" : o.status);
  const failed = ["REJECTED", "CANCELLED", "EXPIRED", "FAILED"].includes(o.status);

  async function cancel() {
    if (!confirm("Cancel this order?")) return;
    try { await api(`/api/orders/${id}/cancel`, { body: { reason: "Cancelled by customer" } }); reload(); } catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className="layout-2">
      <div className="stack">
        <div className="card stack">
          <div className="row-flex between">
            <div>
              <h1 style={{ margin: 0 }}>Order {o.id}</h1>
              <div className="muted small">{o.merchant.name}</div>
            </div>
            <StatusPill s={o.status} />
          </div>
          {o.status === "PENDING_MERCHANT" && <p className="alert alert-warn">Waiting for {o.merchant.name} to confirm your order. We&apos;ll update this page automatically.</p>}
          {o.status === "REJECTED" && <p className="alert alert-bad">The store couldn&apos;t accept this order{o.rejectReason ? `: ${o.rejectReason}` : ""}. {o.paymentMethod === "ONLINE" ? "A refund has been started." : "You won't be charged."}</p>}
          {o.status === "EXPIRED" && <p className="alert alert-bad">The store didn&apos;t respond in time, so this order was cancelled. You won&apos;t be charged.</p>}
          {o.status === "DELIVERY_EXCEPTION" && <p className="alert alert-warn">There&apos;s a problem with delivery. Our team is on it and may call you.</p>}
          {!failed && (
            <ol className="row-flex" style={{ listStyle: "none", padding: 0, margin: 0, gap: 6 }}>
              {STEPS.map((s, i) => (
                <li key={s} className={`pill ${i <= step ? "pill-ok" : ""}`}>{STATUS_LABEL[s]}</li>
              ))}
            </ol>
          )}
          {o.deliveryOtp && !failed && !["DELIVERED", "CLOSED"].includes(o.status) && (
            <div className="card" style={{ background: "var(--brand-soft)", borderColor: "var(--brand)" }}>
              <div className="small">Share this code with your rider at delivery</div>
              <div className="otp-box">{o.deliveryOtp}</div>
            </div>
          )}
          {o.delivery && <div><b>Rider:</b> {o.delivery.riderName} {o.delivery.riderPhone && <a href={`tel:${o.delivery.riderPhone}`} className="small">· Call</a>}</div>}
          <div className="small"><b>Deliver to:</b> {o.addressSnapshot.address}{o.addressSnapshot.deliveryInstructions && <span className="muted"> · {o.addressSnapshot.deliveryInstructions}</span>}</div>
          {CANCELLABLE.includes(o.status) && <button className="btn btn-danger btn-sm" style={{ alignSelf: "flex-start" }} onClick={cancel}>Cancel order</button>}
          {err && <p className="alert alert-bad">{err}</p>}
        </div>
        <div className="card"><h2>Items</h2><Items items={o.items} /></div>
        <div className="card"><h2>Status history</h2><Timeline events={o.events} /></div>
      </div>
      <div className="stack">
        <div className="card stack">
          <h2>Bill</h2>
          <PriceBreakdown p={o.priceSnapshot} />
          <div className="small">Payment: {o.paymentMethod === "COD" ? "Cash on delivery" : "Online"} · <span className="muted">{o.paymentStatus.replace(/_/g, " ").toLowerCase()}</span></div>
          {o.paymentMethod === "COD" && !failed && <div className="muted small">Keep {inr(o.priceSnapshot.customerTotal)} ready.</div>}
        </div>
        <div className="card stack">
          <h2>Need help?</h2>
          <a className="btn" href={`tel:${data.support.phone.replace(/\s/g, "")}`}>Call support</a>
          <a className="btn" href={`https://wa.me/${data.support.whatsapp}?text=${encodeURIComponent(`Help with order ${o.id}`)}`} target="_blank" rel="noreferrer">WhatsApp support</a>
        </div>
      </div>
    </div>
  );
}
