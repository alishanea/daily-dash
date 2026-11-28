"use client";
import { useState } from "react";
import { api } from "@/lib/client";

// Locality presets until a geocoding provider is selected (PRD §12.1). Coordinates are approximate.
const LOCALITIES = [
  { name: "Kelakam town", lat: 11.9089, lng: 75.8017 },
  { name: "Adakkathode", lat: 11.8935, lng: 75.8390 },
  { name: "Kottiyoor", lat: 11.8790, lng: 75.8530 },
  { name: "Kanichar", lat: 11.9300, lng: 75.7830 },
  { name: "Peravoor", lat: 11.8960, lng: 75.7350 },
  { name: "Iritty", lat: 11.9800, lng: 75.6700 },
];

export default function AddressForm({ onSaved, onCancel }: { onSaved: (id: string) => void; onCancel?: () => void }) {
  const [label, setLabel] = useState("Home");
  const [address, setAddress] = useState("");
  const [instr, setInstr] = useState("");
  const [loc, setLoc] = useState(0);
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  function useGps() {
    setErr("");
    if (!navigator.geolocation) return setErr("Location not available on this device");
    navigator.geolocation.getCurrentPosition(
      (p) => setGps({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setErr("Couldn't get your location — choose a locality instead"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const c = gps ?? LOCALITIES[loc];
    try {
      const r = await api<{ address: { id: string } }>("/api/me/addresses", { body: { label, address, lat: c.lat, lng: c.lng, deliveryInstructions: instr, makeDefault: true } });
      onSaved(r.address.id);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={save} className="stack">
      <div className="field-row">
        <label>Label<input value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <label>Locality
          <select value={gps ? "gps" : loc} onChange={(e) => { setGps(null); setLoc(Number(e.target.value)); }}>
            {gps && <option value="gps">Current location</option>}
            {LOCALITIES.map((l, i) => <option key={l.name} value={i}>{l.name}</option>)}
          </select>
        </label>
      </div>
      <button type="button" className="btn btn-sm" onClick={useGps} style={{ alignSelf: "flex-start" }}>📍 Use my current location</button>
      <label>House / street / landmark<textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} required /></label>
      <label>Delivery instructions (optional)<input value={instr} onChange={(e) => setInstr(e.target.value)} placeholder="e.g. Call on arrival, gate code" /></label>
      {err && <p className="alert alert-bad">{err}</p>}
      <div className="row-flex">
        <button className="btn btn-primary" disabled={busy}>Save address</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
