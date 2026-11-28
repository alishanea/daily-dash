"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import AddressSheet, { type SavedAddress } from "./AddressSheet";
import { api, cartCount, cartTotal, inr, useCart } from "@/lib/client";

/** "Select delivery address": saved addresses, add/edit with a map, then "Deliver here". */
export default function AddressBook({ mode, defaultName, defaultPhone }: { mode: "checkout" | "manage"; defaultName: string; defaultPhone: string }) {
  const router = useRouter();
  const cart = useCart();
  const [list, setList] = useState<SavedAddress[] | null>(null);
  const [sel, setSel] = useState<string>("");
  const [sheet, setSheet] = useState<{ open: boolean; edit?: SavedAddress }>({ open: false });
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  async function load(selectId?: string) {
    try {
      const r = await api<{ addresses: SavedAddress[] }>("/api/me/addresses");
      setList(r.addresses);
      setSel(selectId ?? r.addresses.find((a) => a.isDefault)?.id ?? r.addresses[0]?.id ?? "");
      if (!r.addresses.length) setSheet({ open: true });
    } catch (x) {
      setErr((x as Error).message);
      setList([]);
    }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function remove(a: SavedAddress) {
    if (!confirm(`Delete this address?\n${a.address}`)) return;
    try { await api(`/api/me/addresses/${a.id}`, { method: "DELETE" }); await load(); } catch (x) { setErr((x as Error).message); }
  }

  async function deliverHere() {
    const pick = list?.find((a) => a.id === sel);
    if (!pick) return;
    setBusy(true);
    setErr("");
    try {
      if (!pick.isDefault) await api(`/api/me/addresses/${pick.id}`, { method: "PATCH", body: { makeDefault: true } });
      router.push(`/checkout?address=${pick.id}`);
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }

  const n = mounted ? cartCount(cart) : 0;

  return (
    <>
      <Link className="back" href={mode === "manage" ? "/account" : "/cart"}><Icon name="back" size={16} />{mode === "manage" ? "Back to account" : "Back to cart"}</Link>
      <div className="spread" style={{ alignItems: "flex-end", marginBottom: 14 }}>
        <h1 style={{ fontSize: "1.5rem" }}>{mode === "manage" ? "Saved addresses" : "Select delivery address"}</h1>
        {mode === "checkout" && mounted && n > 0 && <span className="small muted">{n} {n === 1 ? "item" : "items"} · {inr(cartTotal(cart))}</span>}
      </div>

      {mode === "checkout" && mounted && n === 0 ? (
        <div className="empty card">
          <h2>Your cart is empty</h2>
          <p>Add something to your cart first, then choose where to deliver it.</p>
          <Link className="btn" href="/">Start shopping</Link>
        </div>
      ) : (
        <div className="stack">
          {saved && <p className="alert alert--ok" role="status">✓ Address saved{mode === "checkout" ? ". Choose it below and tap Deliver here." : "."}</p>}
          <button className="addnew" onClick={() => setSheet({ open: true })}><Icon name="plus" />Add a new address</button>

          {list === null ? (
            <p className="muted small">Loading your saved addresses…</p>
          ) : list.length === 0 ? (
            <div className="card card--soft small">No saved addresses yet. Add one to continue.</div>
          ) : (
            <>
              <p className="small" style={{ fontWeight: 700, color: "var(--dd-ink)" }}>Saved addresses</p>
              <div className="stack" role="radiogroup" aria-label="Saved addresses" style={{ marginTop: 8 }}>
                {list.map((a) => (
                  <label key={a.id} className={`addr ${sel === a.id ? "is-on" : ""}`}>
                    {mode === "checkout" && <input type="radio" name="addr" checked={sel === a.id} onChange={() => setSel(a.id)} />}
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="addr__type">{a.label}{a.isDefault ? " · Default" : ""}</span>
                      <span className="addr__name" style={{ display: "block" }}>{a.name}</span>
                      <span className="addr__text" style={{ display: "block" }}>{a.address}</span>
                      {a.phone && <span className="addr__text" style={{ display: "block" }}>{a.phone}</span>}
                      <span className="addr__actions">
                        <button type="button" onClick={(e) => { e.preventDefault(); setSheet({ open: true, edit: a }); }}>Edit</button>
                        {mode === "manage" && !a.isDefault && <button type="button" onClick={async (e) => { e.preventDefault(); await api(`/api/me/addresses/${a.id}`, { method: "PATCH", body: { makeDefault: true } }); load(); }}>Make default</button>}
                        <button type="button" className="danger" onClick={(e) => { e.preventDefault(); remove(a); }}>Delete</button>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
          {err && <p className="alert" role="alert">{err}</p>}
        </div>
      )}

      {mode === "checkout" && mounted && n > 0 && !!list?.length && (
        <div className="ctabar">
          <button className="btn btn--block" disabled={!sel || busy} onClick={deliverHere}>{busy ? "Please wait…" : "Deliver here →"}</button>
        </div>
      )}

      {sheet.open && (
        <AddressSheet
          edit={sheet.edit}
          defaultName={defaultName}
          defaultPhone={defaultPhone}
          onClose={() => setSheet({ open: false })}
          onSaved={(a) => { setSheet({ open: false }); setSaved(true); load(a.id); }}
        />
      )}
    </>
  );
}
