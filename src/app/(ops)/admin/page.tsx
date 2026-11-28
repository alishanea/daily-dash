"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { api, useApi, inr, fmtTime, STATUS_LABEL } from "@/lib/client";
import { StatusPill, Timeline, Items, type Ev, type Item } from "@/components/OrderBits";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Order = any;
type Data = {
  metrics: Record<string, any>;
  orders: Order[]; merchants: any[]; zones: any[]; pricing: any; riders: any[]; users: any[];
  integrations: any[]; integrationEvents: any[]; products: any[]; productReports: any[]; settlements: any[]; auditLogs: any[];
};

const TABS = ["Overview", "Orders", "Merchants", "Catalogue", "Pricing & zones", "Riders & users", "Integrations", "Settlements", "Audit & reports"] as const;
const ALL_STATUSES = Object.keys(STATUS_LABEL);

export default function AdminPage() {
  const { data, error, reload } = useApi<Data>("/api/admin", 8000);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const [selected, setSelected] = useState<string | null>(null);

  if (error?.status === 401 || error?.status === 403) return <p>Admin access only. <Link href="/login?next=/admin">Sign in</Link></p>;
  if (error) return <p className="alert alert-bad">{error.message}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const act = async (body: object, ok = "Done") => {
    setMsg({});
    try { await api("/api/admin", { body }); setMsg({ ok }); await reload(); return true; } catch (e) { setMsg({ err: (e as Error).message }); return false; }
  };
  const sel = data.orders.find((o) => o.id === selected);

  return (
    <div className="stack">
      <div className="row-flex between">
        <h1 style={{ margin: 0 }}>Operations</h1>
        {data.metrics.needsAttention.length > 0 && (
          <button className="pill pill-bad" style={{ border: 0, cursor: "pointer" }} onClick={() => setTab("Orders")}>{data.metrics.needsAttention.length} order(s) need attention</button>
        )}
      </div>
      <div className="tabs">{TABS.map((t) => <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>{t}</button>)}</div>
      {msg.err && <p className="alert alert-bad" role="alert">{msg.err}</p>}
      {msg.ok && <p className="alert alert-ok">{msg.ok}</p>}

      {tab === "Overview" && <Overview d={data} />}
      {tab === "Orders" && <Orders d={data} onSelect={setSelected} />}
      {tab === "Merchants" && <Merchants d={data} act={act} />}
      {tab === "Catalogue" && <Catalogue d={data} act={act} />}
      {tab === "Pricing & zones" && <Pricing d={data} act={act} />}
      {tab === "Riders & users" && <People d={data} act={act} />}
      {tab === "Integrations" && <Integrations d={data} act={act} onSelect={setSelected} />}
      {tab === "Settlements" && <Settlements d={data} act={act} />}
      {tab === "Audit & reports" && <Audit d={data} />}

      {sel && <OrderDrawer o={sel} d={data} act={act} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Stat({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="card stat"><div className="v">{v}</div><div className="k">{k}</div></div>;
}

function Overview({ d }: { d: Data }) {
  const m = d.metrics;
  return (
    <div className="stack">
      <h2>Operations</h2>
      <div className="grid grid-stats">
        <Stat k="Total orders" v={m.totalOrders} />
        <Stat k="Median accept time" v={m.medianAcceptMin != null ? `${m.medianAcceptMin} min` : "—"} />
        <Stat k="Median order→delivery" v={m.medianDeliveryMin != null ? `${m.medianDeliveryMin} min` : "—"} />
        <Stat k="Cancelled / rejected / expired" v={m.cancellations} />
        <Stat k="Delivery exceptions" v={m.exceptions} />
        <Stat k="Failed ERP transmissions" v={m.transmissionFailures} />
      </div>
      <h2>Commercial (delivered orders)</h2>
      <div className="grid grid-stats">
        <Stat k="GMV" v={inr(m.gmv)} />
        <Stat k="Merchant commission" v={inr(m.commission)} />
        <Stat k="Delivery fees" v={inr(m.deliveryFees)} />
        <Stat k="Platform fees" v={inr(m.platformFees)} />
        <Stat k="Surge" v={inr(m.surge)} />
        <Stat k="Contribution / order" v={inr(m.contributionPerOrder)} />
        <Stat k="Avg order value" v={inr(m.avgOrderValue)} />
        <Stat k="Refunds pending" v={m.refundsPending} />
        <Stat k="Customers / repeat" v={`${m.customers} / ${m.repeatCustomers}`} />
      </div>
      <h2>Orders by state</h2>
      <div className="row-flex">{Object.entries(m.byStatus).map(([s, n]) => <span key={s} className="row-flex" style={{ gap: 4 }}><StatusPill s={s} /> <b>{n as number}</b></span>)}</div>
      <h2>Integrations</h2>
      <div className="grid grid-2">
        {d.integrations.map((i) => {
          const mm = d.merchants.find((x) => x.id === i.merchantId);
          return <div key={i.id} className="card small"><b>{mm?.name}</b> — {i.vendor}<div><span className={`pill ${i.status === "healthy" ? "pill-ok" : "pill-bad"}`}>{i.status}</span> last sync {fmtTime(i.lastSuccessAt)}</div></div>;
        })}
      </div>
    </div>
  );
}

function Orders({ d, onSelect }: { d: Data; onSelect: (id: string) => void }) {
  const [merchant, setMerchant] = useState("");
  const [status, setStatus] = useState("");
  const [pay, setPay] = useState("");
  const [date, setDate] = useState("");
  const [attention, setAttention] = useState(false);
  const list = useMemo(() => d.orders.filter((o) =>
    (!merchant || o.merchantId === merchant) && (!status || o.status === status) && (!pay || o.paymentStatus === pay) &&
    (!date || o.createdAt.slice(0, 10) === date) && (!attention || d.metrics.needsAttention.includes(o.id))), [d, merchant, status, pay, date, attention]);
  return (
    <div className="card stack">
      <div className="field-row">
        <label>Merchant<select value={merchant} onChange={(e) => setMerchant(e.target.value)}><option value="">All</option>{d.merchants.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{ALL_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
        <label>Payment<select value={pay} onChange={(e) => setPay(e.target.value)}><option value="">All</option>{["COD_PENDING", "COD_COLLECTED", "PAID", "FAILED", "REFUND_PENDING", "REFUNDED", "NOT_REQUIRED"].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><input type="checkbox" checked={attention} onChange={(e) => setAttention(e.target.checked)} style={{ width: "auto", minHeight: 0 }} />Needs attention</label>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Order</th><th>Merchant</th><th>Status</th><th>Payment</th><th>Total</th><th>Rider</th><th>ERP</th><th>Created</th></tr></thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id} onClick={() => onSelect(o.id)} style={{ cursor: "pointer", background: d.metrics.needsAttention.includes(o.id) ? "var(--danger-soft)" : undefined }}>
                <td><b>{o.id}</b></td><td>{o.merchant.name}</td><td><StatusPill s={o.status} /></td><td className="small">{o.paymentMethod} · {o.paymentStatus}</td>
                <td>{inr(o.priceSnapshot.customerTotal)}</td><td>{o.delivery?.riderName ?? "—"}</td>
                <td><span className={`pill ${o.integrationState === "failed" ? "pill-bad" : o.integrationState === "pending" ? "pill-warn" : ""}`}>{o.integrationState.replace("_", " ")}</span></td>
                <td className="small">{fmtTime(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted small">No orders match.</p>}
      </div>
    </div>
  );
}

function OrderDrawer({ o, d, act, onClose }: { o: Order; d: Data; act: (b: object, ok?: string) => Promise<boolean>; onClose: () => void }) {
  const [rider, setRider] = useState(d.riders.find((r) => r.availability === "online")?.id ?? d.riders[0]?.id ?? "");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const p = o.priceSnapshot;
  const canAssign = ["CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "RIDER_ASSIGNED", "DELIVERY_EXCEPTION"].includes(o.status);
  const ledger: [string, number][] = [
    ["Item subtotal (MRP)", p.itemSubtotal], ["Item discount", -p.itemDiscount], ["Delivery fee", p.deliveryFee], ["Platform fee", p.platformFee],
    ["Surge fee", p.surgeFee], ["Tax included", p.taxAmount], ["Customer total", p.customerTotal], ["Merchant commission", p.merchantCommission],
    ["Merchant payable", p.merchantPayable], ["Rider payable", p.riderPayable], ["Gateway fee", p.paymentGatewayFee], ["Platform gross revenue", p.platformGrossRevenue],
  ];
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="card stack" style={{ maxWidth: 760, width: "100%", maxHeight: "90vh", overflow: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div className="row-flex between"><h2 style={{ margin: 0 }}>{o.id} · {o.merchant.name}</h2><button className="btn btn-sm" onClick={onClose}>Close</button></div>
        <div className="row-flex"><StatusPill s={o.status} /><span className="pill">{o.paymentMethod} · {o.paymentStatus}</span><span className="pill">ERP: {o.integrationState}{o.externalOrderId ? ` (${o.externalOrderId})` : ""}</span><span className="pill">{o.settlementStatus}</span></div>
        <div className="small"><b>Customer:</b> {o.customer.name} · {o.customer.phone} · {o.addressSnapshot.address} {o.addressSnapshot.deliveryInstructions && `(${o.addressSnapshot.deliveryInstructions})`}</div>
        {o.rejectReason && <div className="small"><b>Reject reason:</b> {o.rejectReason}</div>}
        {o.cancelReason && <div className="small"><b>Cancel reason:</b> {o.cancelReason}</div>}

        <div className="card stack" style={{ background: "var(--surface-2)" }}>
          <b>Dispatch</b>
          <div className="small">Current rider: {o.delivery ? `${o.delivery.riderName} (${o.delivery.status})` : "none"}</div>
          <div className="row-flex">
            <select value={rider} onChange={(e) => setRider(e.target.value)} style={{ maxWidth: 260 }}>
              {d.riders.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.availability} · {r.activeJobs} active</option>)}
            </select>
            <button className="btn btn-primary btn-sm" disabled={!canAssign} onClick={() => act({ action: "assignRider", orderId: o.id, riderId: rider, reason: o.delivery ? "Reassigned by dispatcher" : undefined }, o.delivery ? "Rider reassigned" : "Rider assigned")}>{o.delivery ? "Reassign" : "Assign"}</button>
            {o.delivery && <button className="btn btn-sm btn-danger" onClick={() => { const r = prompt("Reason for removing rider?"); if (r) act({ action: "unassignRider", orderId: o.id, reason: r }, "Rider removed"); }}>Remove rider</button>}
          </div>
          {!canAssign && <div className="muted small">Assign after merchant acceptance and before pickup.</div>}
        </div>

        <div className="card stack" style={{ background: "var(--surface-2)" }}>
          <b>Override status / resolve</b>
          <div className="row-flex">
            <select value={to} onChange={(e) => setTo(e.target.value)} style={{ maxWidth: 220 }}><option value="">Choose next state…</option>{ALL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
            <input placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} style={{ maxWidth: 260 }} />
            <button className="btn btn-sm" disabled={!to || !reason} onClick={() => act({ action: "setStatus", orderId: o.id, to, reason }, `Moved to ${to}`)}>Apply</button>
          </div>
          <div className="row-flex">
            <button className="btn btn-sm" onClick={() => { const amt = prompt(`Refund/adjust amount (max ${p.customerTotal})`, String(p.customerTotal)); const r = amt && prompt("Reason?"); if (amt && r) act({ action: "refund", orderId: o.id, amount: Number(amt), reason: r }, "Refund recorded"); }}>Issue refund / adjustment</button>
            {o.paymentStatus === "REFUND_PENDING" && <button className="btn btn-sm" onClick={() => { const ref = prompt("Gateway refund reference?"); if (ref) act({ action: "markRefunded", orderId: o.id, reference: ref }, "Marked refunded"); }}>Mark refund complete</button>}
          </div>
        </div>

        <div className="grid grid-2">
          <div><b>Items</b><Items items={o.items as Item[]} /></div>
          <div>
            <b>Financial snapshot</b>
            <table className="breakdown small"><tbody>{ledger.map(([k, v]) => <tr key={k}><td>{k}</td><td>{inr(v)}</td></tr>)}<tr><td>Distance</td><td>{p.distanceKm} km</td></tr></tbody></table>
          </div>
        </div>
        <div><b>Event history</b><Timeline events={o.events as Ev[]} /></div>
      </div>
    </div>
  );
}

function Merchants({ d, act }: { d: Data; act: (b: object, ok?: string) => Promise<boolean> }) {
  return (
    <div className="stack">
      {d.merchants.map((m) => (
        <form key={m.id} className="card stack" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          act({ action: "updateMerchant", merchantId: m.id, patch: { minOrderValue: f.get("min"), commissionRatePct: f.get("comm"), responseWindowMin: f.get("win"), stockBufferQty: f.get("buf"), hours: { open: f.get("open"), close: f.get("close") } } }, "Merchant saved");
        }}>
          <div className="row-flex between">
            <h3 style={{ margin: 0 }}>{m.name} <span className="muted small">({m.type})</span></h3>
            <div className="row-flex">
              <span className={`pill ${m.open ? "pill-ok" : "pill-bad"}`}>{m.open ? "Open" : m.reason}</span>
              <button type="button" className={`btn btn-sm ${m.pausedByAdmin ? "btn-primary" : "btn-danger"}`} onClick={() => act({ action: "updateMerchant", merchantId: m.id, patch: { pausedByAdmin: !m.pausedByAdmin } }, m.pausedByAdmin ? "Merchant unpaused" : "Merchant paused")}>{m.pausedByAdmin ? "Unpause" : "Pause merchant"}</button>
              {m.status !== "active" && <button type="button" className="btn btn-sm" onClick={() => act({ action: "updateMerchant", merchantId: m.id, patch: { status: "active" } }, "Activated")}>Set active</button>}
            </div>
          </div>
          <div className="field-row">
            <label>Min order ₹<input name="min" type="number" defaultValue={m.minOrderValue} /></label>
            <label>Commission %<input name="comm" type="number" step="0.1" defaultValue={m.commissionRatePct} /></label>
            <label>Response window (min)<input name="win" type="number" defaultValue={m.responseWindowMin} /></label>
            <label>Stock buffer<input name="buf" type="number" defaultValue={m.stockBufferQty} /></label>
            <label>Opens<input name="open" type="time" defaultValue={m.hours.open} /></label>
            <label>Closes<input name="close" type="time" defaultValue={m.hours.close} /></label>
          </div>
          <button className="btn btn-primary btn-sm" style={{ alignSelf: "flex-start" }}>Save</button>
        </form>
      ))}
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act({ action: "createMerchant", name: f.get("name"), type: f.get("type"), address: f.get("address"), lat: f.get("lat"), lng: f.get("lng") }, "Merchant created (paused)").then((ok) => ok && e.currentTarget?.reset()); }}>
        <h3>Add merchant</h3>
        <div className="field-row">
          <label>Name<input name="name" required /></label>
          <label>Type<select name="type"><option value="supermarket">Supermarket</option><option value="restaurant">Restaurant</option></select></label>
          <label>Address<input name="address" required /></label>
          <label>Latitude<input name="lat" defaultValue="11.9089" /></label>
          <label>Longitude<input name="lng" defaultValue="75.8017" /></label>
        </div>
        <button className="btn btn-sm" style={{ alignSelf: "flex-start" }}>Create</button>
      </form>
    </div>
  );
}

function Catalogue({ d, act }: { d: Data; act: (b: object, ok?: string) => Promise<boolean> }) {
  const open = d.productReports.filter((r) => !r.resolved);
  return (
    <div className="stack">
      {open.length > 0 && (
        <div className="card stack">
          <h3>Merchant-reported issues</h3>
          {open.map((r) => <div key={r.id} className="row-flex between small"><span><b>{d.products.find((p) => p.id === r.productId)?.name}</b>: {r.note}</span><button className="btn btn-sm" onClick={() => act({ action: "resolveReport", reportId: r.id }, "Resolved")}>Resolve</button></div>)}
        </div>
      )}
      <div className="card table-wrap">
        <table className="data">
          <thead><tr><th>Product</th><th>Merchant</th><th>Ext. ID</th><th>Price / MRP</th><th>Stock</th><th>Synced</th><th>Status</th></tr></thead>
          <tbody>
            {d.products.map((p) => (
              <tr key={p.id}>
                <td>{p.name} <span className="muted small">{p.unit}</span></td>
                <td className="small">{d.merchants.find((m) => m.id === p.merchantId)?.name}</td>
                <td className="small">{p.externalProductId}</td>
                <td>{inr(p.price)} / {inr(p.mrp)}</td>
                <td>{p.inventory?.availableQuantity}</td>
                <td className="small">{fmtTime(p.inventory?.syncedAt)}</td>
                <td><button className={`btn btn-sm ${p.status === "active" ? "" : "btn-danger"}`} onClick={() => act({ action: "updateProduct", productId: p.id, status: p.status === "active" ? "paused" : "active" }, "Product updated")}>{p.status === "active" ? "Active — pause" : "Paused — activate"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Pricing({ d, act }: { d: Data; act: (b: object, ok?: string) => Promise<boolean> }) {
  const p = d.pricing;
  const [slabs, setSlabs] = useState<{ minKm: number; maxKm: number; fee: number }[]>(p.slabs);
  return (
    <div className="grid grid-2">
      <form className="card stack" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const g = (k: string) => Number(f.get(k));
        act({ action: "updatePricing", pricing: { slabs, maxDistanceKm: g("max"), platformFee: g("pf"), surgeCap: g("cap"), surgeLevels: String(f.get("levels")).split(",").map(Number), riderBasePayout: g("rb"), riderPerKm: g("rk"), gatewayFeePct: g("gw"), roadDistanceFactor: g("rf") } }, "Pricing saved — applies to new checkouts");
      }}>
        <h3>Delivery slabs</h3>
        {slabs.map((s, i) => (
          <div key={i} className="row-flex">
            <input type="number" step="0.1" value={s.minKm} onChange={(e) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, minKm: Number(e.target.value) } : x)))} style={{ maxWidth: 80 }} aria-label="From km" />–
            <input type="number" step="0.1" value={s.maxKm} onChange={(e) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, maxKm: Number(e.target.value) } : x)))} style={{ maxWidth: 80 }} aria-label="To km" />km ₹
            <input type="number" value={s.fee} onChange={(e) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, fee: Number(e.target.value) } : x)))} style={{ maxWidth: 80 }} aria-label="Fee" />
            <button type="button" className="btn btn-sm" onClick={() => setSlabs(slabs.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className="btn btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setSlabs([...slabs, { minKm: slabs.at(-1)?.maxKm ?? 0, maxKm: (slabs.at(-1)?.maxKm ?? 0) + 2, fee: (slabs.at(-1)?.fee ?? 20) + 10 }])}>+ Slab</button>
        <div className="field-row">
          <label>Max distance km<input name="max" type="number" step="0.1" defaultValue={p.maxDistanceKm} /></label>
          <label>Platform fee ₹<input name="pf" type="number" defaultValue={p.platformFee} /></label>
          <label>Surge cap ₹<input name="cap" type="number" defaultValue={p.surgeCap} /></label>
          <label>Surge levels<input name="levels" defaultValue={p.surgeLevels.join(",")} /></label>
          <label>Rider base ₹<input name="rb" type="number" defaultValue={p.riderBasePayout} /></label>
          <label>Rider per km ₹<input name="rk" type="number" step="0.5" defaultValue={p.riderPerKm} /></label>
          <label>Gateway fee %<input name="gw" type="number" step="0.1" defaultValue={p.gatewayFeePct} /></label>
          <label>Road distance factor<input name="rf" type="number" step="0.05" defaultValue={p.roadDistanceFactor} /></label>
        </div>
        <button className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Save pricing</button>
        <div className="muted small">Last updated {fmtTime(p.updatedAt)}. Existing orders keep their checkout snapshot.</div>
      </form>
      <div className="stack">
        <div className="card stack">
          <h3>Surge (disclosed at checkout)</h3>
          <div className="row-flex">
            {p.surgeLevels.map((s: number) => <button key={s} className={`btn ${p.activeSurge === s ? "btn-primary" : ""}`} onClick={() => act({ action: "updatePricing", pricing: { activeSurge: s } }, `Surge set to ₹${s}`)}>₹{s}</button>)}
          </div>
        </div>
        {d.zones.map((z) => (
          <div key={z.id} className="card stack">
            <h3>Zone: {z.name}</h3>
            <div className="small muted">Centre {z.center.lat}, {z.center.lng}</div>
            <div className="row-flex">
              <label style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>Radius km<input type="number" step="0.5" defaultValue={z.radiusKm} style={{ maxWidth: 90 }} onBlur={(e) => act({ action: "updateZone", zoneId: z.id, radiusKm: Number(e.target.value) }, "Zone updated")} /></label>
              <button className={`btn btn-sm ${z.active ? "btn-danger" : "btn-primary"}`} onClick={() => act({ action: "updateZone", zoneId: z.id, active: !z.active }, z.active ? "Zone paused" : "Zone active")}>{z.active ? "Pause zone" : "Activate zone"}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function People({ d, act }: { d: Data; act: (b: object, ok?: string) => Promise<boolean> }) {
  return (
    <div className="stack">
      <div className="card table-wrap">
        <h3>Riders</h3>
        <table className="data">
          <thead><tr><th>Name</th><th>Phone</th><th>Vehicle</th><th>Availability</th><th>Verified</th><th>Active / done</th><th></th></tr></thead>
          <tbody>{d.riders.map((r) => (
            <tr key={r.id}><td>{r.name}</td><td>{r.phone}</td><td>{r.vehicle}</td><td><span className={`pill ${r.availability === "online" ? "pill-ok" : ""}`}>{r.availability}</span></td>
              <td>{r.verificationStatus === "verified" ? "✓" : <button className="btn btn-sm" onClick={() => act({ action: "verifyRider", riderId: r.id }, "Rider verified")}>Verify</button>}</td>
              <td>{r.activeJobs} / {r.completed}</td><td></td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className="card table-wrap">
        <h3>Users & roles</h3>
        <table className="data">
          <thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Merchant</th><th>Status</th></tr></thead>
          <tbody>{d.users.map((u) => (
            <tr key={u.id}><td>{u.name}</td><td>{u.phone}</td><td>{u.role}</td><td>{d.merchants.find((m) => m.id === u.merchantId)?.name ?? ""}</td>
              <td><button className={`btn btn-sm ${u.status === "active" ? "" : "btn-danger"}`} onClick={() => act({ action: "setUserStatus", userId: u.id, status: u.status === "active" ? "disabled" : "active" }, "User updated")}>{u.status}</button></td></tr>
          ))}</tbody>
        </table>
      </div>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act({ action: "createUser", name: f.get("name"), phone: f.get("phone"), role: f.get("role"), merchantId: f.get("merchantId"), vehicle: f.get("vehicle") }, "User created"); }}>
        <h3>Add staff / rider</h3>
        <div className="field-row">
          <label>Name<input name="name" required /></label>
          <label>Mobile<input name="phone" required /></label>
          <label>Role<select name="role"><option value="rider">Rider</option><option value="merchant_operator">Merchant operator</option><option value="merchant_manager">Merchant manager</option><option value="admin">Admin</option></select></label>
          <label>Merchant (staff)<select name="merchantId">{d.merchants.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          <label>Vehicle (rider)<input name="vehicle" /></label>
        </div>
        <button className="btn btn-sm" style={{ alignSelf: "flex-start" }}>Create</button>
      </form>
    </div>
  );
}

function Integrations({ d, act, onSelect }: { d: Data; act: (b: object, ok?: string) => Promise<boolean>; onSelect: (id: string) => void }) {
  const [csv, setCsv] = useState("sku,name,category,unit,price,mrp,tax_pct,stock\nGHEE500,Ghee,Staples & Oils,500 ml,320,340,12,10");
  const [csvMerchant, setCsvMerchant] = useState(d.merchants[1]?.id ?? "");
  return (
    <div className="stack">
      <div className="grid grid-2">
        {d.integrations.map((i) => {
          const m = d.merchants.find((x) => x.id === i.merchantId);
          return (
            <div key={i.id} className="card stack">
              <div className="row-flex between"><b>{m?.name}</b><span className={`pill ${i.status === "healthy" ? "pill-ok" : i.status === "not_configured" ? "" : "pill-bad"}`}>{i.status}</span></div>
              <div className="small">Vendor: {i.vendor} {i.version && `· v${i.version}`}<br />Mode: {i.mode} · Order injection: {i.supportsOrderInjection ? "yes" : "no (fallback queue)"}<br />Secret ref: <code>{i.secretReference || "—"}</code><br />Last success {fmtTime(i.lastSuccessAt)} · Stale after {i.staleAfterMin} min</div>
              <div className="row-flex">
                <button className="btn btn-sm btn-primary" disabled={i.mode === "csv_fallback"} onClick={() => act({ action: "syncIntegration", integrationId: i.id }, "Sync completed")}>Sync now</button>
                {i.mode !== "csv_fallback" && <button className="btn btn-sm" onClick={() => act({ action: "setIntegrationOutage", integrationId: i.id, down: i.status !== "down" }, "Updated")}>{i.status === "down" ? "End simulated outage" : "Simulate outage"}</button>}
              </div>
              <div className="muted small">Webhook URL: /api/webhooks/erp/{i.id}</div>
            </div>
          );
        })}
      </div>
      <div className="card stack">
        <div className="row-flex between"><h3 style={{ margin: 0 }}>Sync, order & webhook events</h3><button className="btn btn-sm" onClick={() => act({ action: "runWorker" }, "Worker ran — due retries processed")}>Run retry worker now</button></div>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Time</th><th>Merchant</th><th>Dir</th><th>Event</th><th>Order</th><th>Status</th><th>Retries</th><th>Detail</th><th></th></tr></thead>
            <tbody>{d.integrationEvents.map((e) => (
              <tr key={e.id}>
                <td className="small">{fmtTime(e.createdAt)}</td><td className="small">{d.merchants.find((m) => m.id === e.merchantId)?.name}</td><td>{e.direction === "inbound" ? "←" : "→"}</td>
                <td className="small">{e.eventType}</td><td>{e.orderId ? <button className="btn btn-sm" onClick={() => onSelect(e.orderId)}>{e.orderId}</button> : ""}</td>
                <td><span className={`pill ${e.status === "processed" ? "pill-ok" : e.status === "dead_letter" || e.status === "failed" ? "pill-bad" : "pill-warn"}`}>{e.status}</span></td>
                <td>{e.retryCount}</td><td className="small">{e.error ?? e.payloadSummary}{e.nextRetryAt && <div className="muted">next {fmtTime(e.nextRetryAt)}</div>}</td>
                <td>{(e.status === "dead_letter" || e.status === "pending_retry") && e.orderId && <button className="btn btn-sm" onClick={() => act({ action: "retryEvent", eventId: e.id }, "Retry attempted")}>Retry</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
      <div className="card stack">
        <h3>CSV catalogue import (fallback mode)</h3>
        <p className="muted small">Columns: sku,name,category,unit,price,mrp,tax_pct,stock. Existing SKUs are updated; new ones are created.</p>
        <label>Merchant<select value={csvMerchant} onChange={(e) => setCsvMerchant(e.target.value)}>{d.merchants.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} />
        <textarea rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} style={{ fontFamily: "monospace", fontSize: "0.85rem" }} />
        <button className="btn btn-primary btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => act({ action: "importCsv", merchantId: csvMerchant, csv }, "Catalogue imported")}>Import</button>
      </div>
    </div>
  );
}

function Settlements({ d, act }: { d: Data; act: (b: object, ok?: string) => Promise<boolean> }) {
  const name = (s: any) => (s.partyType === "merchant" ? d.merchants.find((m) => m.id === s.partyId)?.name : d.riders.find((r) => r.id === s.partyId)?.name) ?? s.partyId;
  const unsettled = d.orders.filter((o) => ["DELIVERED"].includes(o.status) && o.settlementStatus === "unsettled");
  return (
    <div className="stack">
      <div className="card row-flex between">
        <div><b>{unsettled.length}</b> delivered order(s) awaiting settlement · merchant payable {inr(unsettled.reduce((s, o) => s + o.priceSnapshot.merchantPayable, 0))} · rider payable {inr(unsettled.reduce((s, o) => s + o.priceSnapshot.riderPayable, 0))}</div>
        <button className="btn btn-primary btn-sm" disabled={!unsettled.length} onClick={() => act({ action: "generateSettlements" }, "Settlement batch created")}>Generate settlement batch</button>
      </div>
      <div className="card table-wrap">
        <table className="data">
          <thead><tr><th>Period</th><th>Party</th><th>Type</th><th>Orders</th><th>Amount</th><th>Status</th><th></th></tr></thead>
          <tbody>{d.settlements.map((s) => (
            <tr key={s.id}><td>{s.period}</td><td>{name(s)}</td><td>{s.partyType}</td><td className="small">{s.orderIds.join(", ")}</td><td>{inr(s.amount)}</td>
              <td><span className={`pill ${s.status === "paid" ? "pill-ok" : "pill-warn"}`}>{s.status}</span> {s.transactionReference && <span className="small muted">{s.transactionReference}</span>}</td>
              <td>{s.status === "pending" && <button className="btn btn-sm" onClick={() => { const r = prompt("Bank / UPI transaction reference?"); if (r) act({ action: "markSettlementPaid", settlementId: s.id, reference: r }, "Marked paid"); }}>Mark paid</button>}</td></tr>
          ))}</tbody>
        </table>
        {!d.settlements.length && <p className="muted small">No settlements yet.</p>}
      </div>
      <p className="muted small">COD collected by riders: reconcile against the rider export before marking rider settlements paid. Settlement terms and tax treatment require CA review.</p>
    </div>
  );
}

function Audit({ d }: { d: Data }) {
  return (
    <div className="stack">
      <div className="card row-flex">
        <b>Export CSV:</b>
        {["orders", "sales", "riders", "settlements", "audit"].map((t) => <a key={t} className="btn btn-sm" href={`/api/admin/export?type=${t}`}>{t}</a>)}
      </div>
      <div className="card table-wrap">
        <h3>Audit log</h3>
        <table className="data">
          <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
          <tbody>{d.auditLogs.map((l) => (
            <tr key={l.id}><td className="small">{fmtTime(l.timestamp)}</td><td className="small">{d.users.find((u) => u.id === l.actorId)?.name ?? l.actorId}</td><td>{l.action}</td><td className="small">{l.entityType}:{l.entityId}</td><td className="small muted">{l.metadata ? JSON.stringify(l.metadata).slice(0, 120) : ""}</td></tr>
          ))}</tbody>
        </table>
      </div>
      {process.env.NODE_ENV !== "production" && (
        <button className="btn btn-danger btn-sm" style={{ alignSelf: "flex-start" }} onClick={async () => { if (confirm("Reset all demo data?")) { await api("/api/admin", { body: { action: "resetDemo" } }); location.reload(); } }}>Reset demo data</button>
      )}
    </div>
  );
}
