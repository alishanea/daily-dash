"use client";
import { useState } from "react";
import Link from "next/link";
import { api, useApi, inr, fmtTime } from "@/lib/client";
import { StatusPill, Items, mapsLink, type Item } from "@/components/OrderBits";

type Job = {
  delivery: { id: string; status: string; assignedAt: string; deliveredAt?: string };
  payout: number;
  order: {
    id: string; status: string; paymentMethod: string; paymentStatus: string; priceSnapshot: { customerTotal: number; distanceKm: number };
    merchant: { name: string; address: string; coordinates: { lat: number; lng: number } };
    addressSnapshot: { address: string; deliveryInstructions: string; coordinates: { lat: number; lng: number } };
    customer: { name: string; phone?: string }; items: Item[];
  };
};
type Data = { rider: { name: string; availability: string; vehicle: string; verificationStatus: string }; active: Job[]; completed: Job[]; earnings: { deliveries: number; total: number; codHeld: number } };

export default function RiderPage() {
  const { data, error, reload } = useApi<Data>("/api/rider", 7000);
  const [err, setErr] = useState("");
  const [otp, setOtp] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<"active" | "history">("active");

  if (error?.status === 401 || error?.status === 403) return <p>Rider access only. <Link href="/login?next=/rider">Sign in</Link></p>;
  if (error) return <p className="alert alert-bad">{error.message}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const act = async (id: string, action: string, extra: object = {}) => {
    setErr("");
    try { await api(`/api/rider/deliveries/${id}`, { body: { action, ...extra } }); await reload(); } catch (e) { setErr((e as Error).message); }
  };
  const online = data.rider.availability === "online";

  return (
    <div className="stack" style={{ maxWidth: 640, margin: "0 auto" }}>
      <div className="card row-flex between">
        <div><h1 style={{ margin: 0 }}>{data.rider.name}</h1><div className="muted small">{data.rider.vehicle}</div></div>
        <button className={`btn ${online ? "btn-primary" : ""}`} onClick={async () => { await api("/api/rider", { method: "PATCH", body: { availability: online ? "offline" : "online" } }); reload(); }}>
          {online ? "● Online" : "○ Offline"} — tap to go {online ? "offline" : "online"}
        </button>
      </div>
      <div className="grid grid-stats">
        <div className="card stat"><div className="v">{data.earnings.deliveries}</div><div className="k">Completed</div></div>
        <div className="card stat"><div className="v">{inr(data.earnings.total)}</div><div className="k">Earnings</div></div>
        <div className="card stat"><div className="v">{inr(data.earnings.codHeld)}</div><div className="k">Cash collected (to hand over)</div></div>
      </div>
      {err && <p className="alert alert-bad" role="alert">{err}</p>}
      <div className="tabs">
        <button className={`tab ${tab === "active" ? "active" : ""}`} onClick={() => setTab("active")}>Active ({data.active.length})</button>
        <button className={`tab ${tab === "history" ? "active" : ""}`} onClick={() => setTab("history")}>History</button>
      </div>

      {tab === "active" && !data.active.length && <p className="muted">No assigned deliveries. Stay online to receive jobs.</p>}
      {tab === "active" && data.active.map(({ delivery: d, order: o, payout }) => {
        const atPickupStage = ["ASSIGNED", "ACCEPTED", "ARRIVED_PICKUP"].includes(d.status);
        return (
          <div key={d.id} className="card stack">
            <div className="row-flex between"><b>{o.id}</b><StatusPill s={o.status} /></div>
            <div className="small">Payout {inr(payout)} · {o.priceSnapshot.distanceKm} km {o.paymentMethod === "COD" && <b> · Collect {inr(o.priceSnapshot.customerTotal)} cash</b>}</div>
            <div className="card" style={{ background: "var(--surface-2)" }}>
              <div className="small muted">PICKUP</div>
              <b>{o.merchant.name}</b><div className="small">{o.merchant.address}</div>
              <a className="btn btn-sm" href={mapsLink(o.merchant.coordinates)} target="_blank" rel="noreferrer" style={{ marginTop: 6 }}>Navigate to pickup</a>
            </div>
            <div className="card" style={{ background: "var(--surface-2)" }}>
              <div className="small muted">DROP</div>
              <b>{o.customer.name}</b> {o.customer.phone && <a href={`tel:${o.customer.phone}`} className="small">· Call</a>}
              <div className="small">{o.addressSnapshot.address}</div>
              {o.addressSnapshot.deliveryInstructions && <div className="small muted">Note: {o.addressSnapshot.deliveryInstructions}</div>}
              <a className="btn btn-sm" href={mapsLink(o.addressSnapshot.coordinates)} target="_blank" rel="noreferrer" style={{ marginTop: 6 }}>Navigate to customer</a>
            </div>
            <details><summary className="small">Items ({o.items.length})</summary><Items items={o.items} /></details>

            <div className="row-flex">
              {d.status === "ASSIGNED" && (
                <>
                  <button className="btn btn-primary" onClick={() => act(d.id, "accept")}>Accept job</button>
                  <button className="btn btn-danger" onClick={() => { const n = prompt("Reason for declining?"); if (n) act(d.id, "decline", { note: n }); }}>Decline</button>
                </>
              )}
              {["ASSIGNED", "ACCEPTED"].includes(d.status) && <button className="btn" onClick={() => act(d.id, "arrived")}>Arrived at pickup</button>}
              {atPickupStage && (
                <button className="btn btn-primary" disabled={!["READY_FOR_PICKUP", "RIDER_ASSIGNED"].includes(o.status)} onClick={() => act(d.id, "pickup")}>
                  {["READY_FOR_PICKUP", "RIDER_ASSIGNED"].includes(o.status) ? "Confirm picked up" : "Waiting for store…"}
                </button>
              )}
              {d.status === "PICKED_UP" && <button className="btn btn-primary" onClick={() => act(d.id, "out")}>Start delivery</button>}
            </div>
            {["PICKED_UP", "OUT_FOR_DELIVERY"].includes(d.status) && (
              <form className="row-flex" onSubmit={(e) => { e.preventDefault(); act(d.id, "complete", { otp: otp[d.id] }); }}>
                <input inputMode="numeric" maxLength={4} placeholder="Customer OTP" value={otp[d.id] ?? ""} onChange={(e) => setOtp({ ...otp, [d.id]: e.target.value })} style={{ maxWidth: 160 }} aria-label="Customer delivery OTP" />
                <button className="btn btn-primary">Complete delivery</button>
              </form>
            )}
            {!atPickupStage && d.status !== "EXCEPTION" && (
              <button className="btn btn-sm btn-danger" style={{ alignSelf: "flex-start" }} onClick={() => { const n = prompt("Describe the problem (customer unreachable, wrong address…)"); if (n) act(d.id, "exception", { note: n }); }}>Report a problem</button>
            )}
            {d.status === "EXCEPTION" && <p className="alert alert-warn small">Problem reported — dispatch will contact you.</p>}
          </div>
        );
      })}

      {tab === "history" && (
        <div className="card table-wrap">
          <table className="data">
            <thead><tr><th>Order</th><th>Delivered</th><th>Payout</th></tr></thead>
            <tbody>{data.completed.map((j) => <tr key={j.delivery.id}><td>{j.order.id}<div className="muted small">{j.order.merchant.name}</div></td><td>{fmtTime(j.delivery.deliveredAt)}</td><td>{inr(j.payout)}</td></tr>)}</tbody>
          </table>
          {!data.completed.length && <p className="muted small">No completed deliveries yet.</p>}
        </div>
      )}
    </div>
  );
}
