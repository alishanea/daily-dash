"use client";
import { useState } from "react";
import Link from "next/link";
import { api, useApi, inr, fmtTime } from "@/lib/client";
import { StatusPill, Items, type Item } from "@/components/OrderBits";

type Order = {
  id: string; status: string; createdAt: string; integrationState: string; externalOrderId: string | null; rejectReason?: string;
  addressSnapshot: { deliveryInstructions: string }; customer: { name: string }; items: Item[]; note?: string;
  priceSnapshot: { itemSubtotal: number; itemDiscount: number; merchantPayable: number }; delivery: { riderName?: string; status: string } | null;
};
type Product = { id: string; name: string; sku: string; unit: string; price: number; status: string; inventory?: { availableQuantity: number; syncedAt: string; stockStatus: string } };
type Data = {
  role: string;
  merchant: { id: string; name: string; status: string; open: boolean; reason?: string; hours: { open: string; close: string }; responseWindowMin: number; pausedByAdmin: boolean };
  integration?: { vendor: string; mode: string; status: string; lastSuccessAt: string | null; stale: boolean; supportsOrderInjection: boolean };
  orders: Order[]; products: Product[]; reports: { id: string; productId: string; note: string; resolved: boolean }[];
  statement: { orders: number; gross: number; commission: number; payable: number; unsettledPayable: number; settlements: { id: string; period: string; amount: number; status: string; transactionReference?: string }[] };
};

const TABS = [
  { k: "new", label: "New", match: ["PENDING_MERCHANT"] },
  { k: "active", label: "Accepted / Preparing", match: ["CONFIRMED", "PREPARING", "CANCEL_REQUESTED"] },
  { k: "ready", label: "Ready for pickup", match: ["READY_FOR_PICKUP", "RIDER_ASSIGNED"] },
  { k: "done", label: "Completed", match: ["PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED", "CLOSED"] },
  { k: "cancelled", label: "Cancelled", match: ["REJECTED", "CANCELLED", "EXPIRED", "FAILED"] },
  { k: "catalogue", label: "Catalogue & sync" },
  { k: "settings", label: "Hours & pause" },
  { k: "statement", label: "Sales & settlement" },
] as const;

export default function MerchantPage() {
  const { data, error, reload } = useApi<Data>("/api/merchant", 7000);
  const [tab, setTab] = useState<string>("new");
  const [err, setErr] = useState("");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("Item out of stock");

  if (error?.status === 401 || error?.status === 403) return <p>Merchant access only. <Link href="/login?next=/merchant">Sign in</Link></p>;
  if (error) return <p className="alert alert-bad">{error.message}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const act = async (fn: () => Promise<unknown>) => { setErr(""); try { await fn(); await reload(); } catch (e) { setErr((e as Error).message); } };
  const orderAction = (id: string, action: string, r?: string) => act(() => api(`/api/merchant/orders/${id}`, { body: { action, reason: r } }));
  const patch = (b: object) => act(() => api("/api/merchant", { method: "PATCH", body: b }));
  const cur = TABS.find((t) => t.k === tab)!;
  const count = (m: readonly string[]) => data.orders.filter((o) => m.includes(o.status)).length;
  const m = data.merchant;
  const isManager = data.role === "merchant_manager";

  return (
    <div className="stack">
      <div className="row-flex between">
        <div>
          <h1 style={{ margin: 0 }}>{m.name}</h1>
          <div className="muted small">Orders auto-refresh every few seconds · respond within {m.responseWindowMin} min</div>
        </div>
        <div className="row-flex">
          <span className={`pill ${m.open ? "pill-ok" : "pill-bad"}`}>{m.open ? "Accepting orders" : m.reason ?? "Not accepting"}</span>
          {m.status === "active"
            ? <button className="btn btn-sm" onClick={() => patch({ status: "paused" })}>Pause online orders</button>
            : <button className="btn btn-sm btn-primary" onClick={() => patch({ status: "active" })}>Resume orders</button>}
        </div>
      </div>
      {data.integration && !data.integration.supportsOrderInjection && (
        <p className="alert alert-warn small">Your POS can&apos;t receive DailyDash orders automatically, so accept and manage them here. Bill them in your POS as usual.</p>
      )}
      {err && <p className="alert alert-bad">{err}</p>}

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.k} className={`tab ${tab === t.k ? "active" : ""}`} onClick={() => setTab(t.k)}>
            {t.label}{"match" in t && count(t.match) > 0 && ` (${count(t.match)})`}
          </button>
        ))}
      </div>

      {"match" in cur && (
        <div className="grid grid-2">
          {data.orders.filter((o) => (cur.match as readonly string[]).includes(o.status)).map((o) => (
            <div key={o.id} className="card stack">
              <div className="row-flex between"><b>{o.id}</b><StatusPill s={o.status} /></div>
              <div className="muted small">{fmtTime(o.createdAt)} · {o.customer.name}{o.externalOrderId && ` · POS ${o.externalOrderId}`}</div>
              {o.integrationState === "pending" && <span className="pill pill-warn">POS sync pending</span>}
              <Items items={o.items} />
              {o.note && <div className="small"><b>Customer note:</b> {o.note}</div>}
              {o.addressSnapshot.deliveryInstructions && <div className="small"><b>Instructions:</b> {o.addressSnapshot.deliveryInstructions}</div>}
              <div className="small">Order value {inr(o.priceSnapshot.itemSubtotal - o.priceSnapshot.itemDiscount)} · Your payable {inr(o.priceSnapshot.merchantPayable)}</div>
              {o.delivery && <div className="small">Rider: {o.delivery.riderName}</div>}
              {o.rejectReason && <div className="small muted">Reason: {o.rejectReason}</div>}
              <div className="row-flex">
                {o.status === "PENDING_MERCHANT" && (
                  <>
                    <button className="btn btn-primary" onClick={() => orderAction(o.id, "accept")}>Accept</button>
                    <button className="btn btn-danger" onClick={() => setRejecting(o.id)}>Reject</button>
                  </>
                )}
                {o.status === "CONFIRMED" && <button className="btn btn-primary" onClick={() => orderAction(o.id, "preparing")}>Start {m.name.includes("Kitchen") ? "preparing" : "packing"}</button>}
                {o.status === "PREPARING" && <button className="btn btn-primary" onClick={() => orderAction(o.id, "ready")}>Mark ready for pickup</button>}
                {o.status === "CANCEL_REQUESTED" && <button className="btn btn-danger" onClick={() => orderAction(o.id, "cancel_ack")}>Confirm cancellation</button>}
              </div>
            </div>
          ))}
          {count(cur.match as readonly string[]) === 0 && <p className="muted">No orders here.</p>}
        </div>
      )}

      {tab === "catalogue" && (
        <div className="card stack">
          {data.integration && (
            <div className="row-flex">
              <span>Source: <b>{data.integration.vendor}</b> ({data.integration.mode.replace("_", " ")})</span>
              <span className={`pill ${data.integration.stale ? "pill-bad" : data.integration.status === "healthy" ? "pill-ok" : "pill-warn"}`}>{data.integration.stale ? "Stale" : data.integration.status}</span>
              <span className="muted small">Last sync {fmtTime(data.integration.lastSuccessAt)}</span>
            </div>
          )}
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Product</th><th>SKU</th><th>Price</th><th>Stock</th><th>Online</th><th></th></tr></thead>
              <tbody>
                {data.products.map((p) => {
                  const reported = data.reports.some((r) => r.productId === p.id && !r.resolved);
                  return (
                    <tr key={p.id}>
                      <td>{p.name} <span className="muted small">{p.unit}</span></td>
                      <td className="small">{p.sku}</td>
                      <td>{inr(p.price)}</td>
                      <td>{p.inventory?.availableQuantity ?? 0}</td>
                      <td>
                        {isManager ? (
                          <button className={`btn btn-sm ${p.status === "active" ? "" : "btn-danger"}`} onClick={() => patch({ productId: p.id, productStatus: p.status === "active" ? "paused" : "active" })}>{p.status === "active" ? "Shown" : "Hidden"}</button>
                        ) : <span className="pill">{p.status}</span>}
                      </td>
                      <td>{reported ? <span className="pill pill-warn">Reported</span> : <button className="btn btn-sm" onClick={() => { const n = prompt("What's wrong with this product or price?"); if (n) patch({ reportProductId: p.id, reportNote: n }); }}>Report issue</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="card stack" style={{ maxWidth: 480 }}>
          <h2>Operating hours</h2>
          {!isManager && <p className="muted small">Only a merchant manager can change hours.</p>}
          <form className="field-row" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); patch({ open: f.get("open"), close: f.get("close") }); }}>
            <label>Opens<input name="open" type="time" defaultValue={m.hours.open} disabled={!isManager} /></label>
            <label>Closes<input name="close" type="time" defaultValue={m.hours.close} disabled={!isManager} /></label>
            <button className="btn btn-primary" disabled={!isManager} style={{ alignSelf: "end" }}>Save hours</button>
          </form>
          <h2>Availability</h2>
          <div className="row-flex">
            <button className={`btn ${m.status === "active" ? "btn-primary" : ""}`} onClick={() => patch({ status: "active" })}>Open</button>
            <button className={`btn ${m.status === "paused" ? "btn-primary" : ""}`} onClick={() => patch({ status: "paused" })}>Pause online orders</button>
            <button className={`btn ${m.status === "closed" ? "btn-primary" : ""}`} onClick={() => patch({ status: "closed" })}>Temporarily closed</button>
          </div>
          {m.pausedByAdmin && <p className="alert alert-warn small">DailyDash operations has paused your store. Contact support to resume.</p>}
        </div>
      )}

      {tab === "statement" && (
        <div className="stack">
          <div className="grid grid-stats">
            <div className="card stat"><div className="v">{data.statement.orders}</div><div className="k">Delivered orders</div></div>
            <div className="card stat"><div className="v">{inr(data.statement.gross)}</div><div className="k">Sales value</div></div>
            <div className="card stat"><div className="v">{inr(data.statement.commission)}</div><div className="k">DailyDash commission</div></div>
            <div className="card stat"><div className="v">{inr(data.statement.payable)}</div><div className="k">Total payable to you</div></div>
            <div className="card stat"><div className="v">{inr(data.statement.unsettledPayable)}</div><div className="k">Not yet settled</div></div>
          </div>
          <div className="card table-wrap">
            <h2>Settlements</h2>
            <table className="data">
              <thead><tr><th>Period</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead>
              <tbody>{data.statement.settlements.map((s) => <tr key={s.id}><td>{s.period}</td><td>{inr(s.amount)}</td><td>{s.status}</td><td>{s.transactionReference ?? "—"}</td></tr>)}</tbody>
            </table>
            {!data.statement.settlements.length && <p className="muted small">No settlements yet.</p>}
          </div>
        </div>
      )}

      {rejecting && (
        <div className="modal-bg">
          <form className="card modal stack" onSubmit={(e) => { e.preventDefault(); orderAction(rejecting, "reject", reason); setRejecting(null); }}>
            <h2>Reject {rejecting}?</h2>
            <label>Reason
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option>Item out of stock</option><option>Store closing / too busy</option><option>Price mismatch</option><option>Other</option>
              </select>
            </label>
            <div className="row-flex"><button className="btn btn-danger">Reject order</button><button type="button" className="btn" onClick={() => setRejecting(null)}>Back</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
