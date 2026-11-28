"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "./Icon";
import { statusClass } from "./OrderView";
import { api, fmtTime, inr, STATUS_LABEL, useApi } from "@/lib/client";

type Orders = { orders: { id: string; status: string; total: number; createdAt: string; merchant?: string; itemCount: number }[] };

export default function AccountView({ user }: { user: { name: string; phone: string; email: string } }) {
  const router = useRouter();
  const { data } = useApi<Orders>("/api/me/orders");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name === "Customer" ? "" : user.name);
  const [email, setEmail] = useState(user.email);
  const [shown, setShown] = useState({ name: user.name, email: user.email });
  const [err, setErr] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await api("/api/me", { method: "PATCH", body: { name, email } });
      setShown({ name, email });
      setEditing(false);
    } catch (x) { setErr((x as Error).message); }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="stack">
      <h1 style={{ fontSize: "1.5rem" }}>Your account</h1>

      <section className="card">
        {editing ? (
          <form className="stack" onSubmit={save}>
            <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" required /></label>
            <label className="field">Email <small>(optional, for receipts)</small><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} autoComplete="email" /></label>
            {err && <p className="alert">{err}</p>}
            <div className="row"><button className="btn btn--sm">Save</button><button type="button" className="btn btn--sm btn--ghost" onClick={() => setEditing(false)}>Cancel</button></div>
          </form>
        ) : (
          <div className="spread" style={{ alignItems: "flex-start" }}>
            <div>
              <p className="addr__name" style={{ fontSize: "1.0625rem" }}>{shown.name || "Add your name"}</p>
              <p className="small muted">{user.phone.startsWith("+") ? user.phone : `+91 ${user.phone}`}</p>
              {shown.email && <p className="small muted">{shown.email}</p>}
            </div>
            <button className="link small" style={{ background: "none", border: 0 }} onClick={() => setEditing(true)}>Edit</button>
          </div>
        )}
      </section>

      <Link href="/delivery-address?manage=1" className="card spread">
        <span className="row"><Icon name="pin" />Saved addresses</span><Icon name="arrow" size={18} />
      </Link>

      <section>
        <h2 style={{ fontSize: "1.1875rem", margin: "8px 0 10px" }}>Your orders</h2>
        {!data ? <p className="muted small">Loading…</p> : data.orders.length === 0 ? (
          <div className="card card--soft small">No orders yet. <Link className="link" href="/">Start shopping</Link></div>
        ) : (
          <div className="olist">
            {data.orders.map((o) => (
              <Link key={o.id} href={`/orders/${o.id}`} className="card ocard">
                <div>
                  <b>{o.id}</b> <span className="small muted">· {o.merchant}</span>
                  <p className="small muted">{fmtTime(o.createdAt)} · {o.itemCount} {o.itemCount === 1 ? "item" : "items"} · {inr(o.total)}</p>
                </div>
                <span className={statusClass(o.status)}>{STATUS_LABEL[o.status] ?? o.status}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <button className="btn btn--ghost" onClick={logout}>Log out</button>
    </div>
  );
}
