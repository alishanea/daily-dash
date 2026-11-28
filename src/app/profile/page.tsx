"use client";
import { useState } from "react";
import Link from "next/link";
import { useApi } from "@/lib/client";
import AddressForm from "@/components/AddressForm";

type Me = { user: { name: string; phone: string; role: string } | null; support: { phone: string; whatsapp: string; email: string } };
type Address = { id: string; label: string; address: string; deliveryInstructions: string; isDefault: boolean };

export default function Profile() {
  const me = useApi<Me>("/api/auth/me");
  const addrs = useApi<{ addresses: Address[] }>(me.data?.user?.role === "customer" ? "/api/me/addresses" : null);
  const [adding, setAdding] = useState(false);
  if (me.data && !me.data.user) return <p>Please <Link href="/login?next=/profile">sign in</Link>.</p>;
  if (!me.data) return <p className="muted">Loading…</p>;
  const s = me.data.support;
  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <div className="card">
        <h1>{me.data.user!.name}</h1>
        <div className="muted">+91 {me.data.user!.phone}</div>
      </div>
      <div className="card stack">
        <h2>Saved addresses</h2>
        {addrs.data?.addresses.map((a) => (
          <div key={a.id}><b>{a.label}</b> {a.isDefault && <span className="pill pill-ok">Default</span>}<div className="small">{a.address}</div>{a.deliveryInstructions && <div className="muted small">{a.deliveryInstructions}</div>}</div>
        ))}
        {adding ? <AddressForm onSaved={() => { setAdding(false); addrs.reload(); }} onCancel={() => setAdding(false)} /> : <button className="btn btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAdding(true)}>+ Add address</button>}
      </div>
      <div className="card stack">
        <h2>Support</h2>
        <div className="small">DailyDash handles all order questions first and contacts the store for you.</div>
        <div className="row-flex">
          <a className="btn" href={`tel:${s.phone.replace(/\s/g, "")}`}>Call {s.phone}</a>
          <a className="btn" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp</a>
          <a className="btn" href={`mailto:${s.email}`}>Email</a>
        </div>
      </div>
    </div>
  );
}
