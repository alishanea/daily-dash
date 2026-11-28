"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LMap } from "leaflet";
import Icon from "./Icon";
import { api } from "@/lib/client";

export type SavedAddress = {
  id: string;
  label: string;
  name?: string;
  phone?: string;
  house?: string;
  area?: string;
  city?: string;
  pin?: string;
  state?: string;
  address: string;
  coordinates: { lat: number; lng: number };
  deliveryInstructions?: string;
  isDefault: boolean;
};

const KELAKAM = { lat: 11.9089, lng: 75.8017 };
const NOMINATIM = "https://nominatim.openstreetmap.org";
const STATES = ["Kerala", "Karnataka", "Tamil Nadu", "Andhra Pradesh", "Telangana", "Goa", "Maharashtra", "Puducherry", "Lakshadweep", "Delhi", "Other"];

type Geo = { display_name: string; lat: string; lon: string; address?: Record<string, string> };

function fromGeo(a: Record<string, string> = {}) {
  return {
    area: a.suburb || a.neighbourhood || a.village || a.hamlet || a.quarter || a.road || "",
    city: a.city || a.town || a.village || a.municipality || a.county || a.state_district || "",
    pin: (a.postcode || "").replace(/\s/g, "").slice(0, 6),
    state: a.state || "",
  };
}

/** Bottom sheet: search a place, drag the map under the centre pin, fill in the details. */
export default function AddressSheet({ edit, defaultName, defaultPhone, onClose, onSaved }: {
  edit?: SavedAddress; defaultName: string; defaultPhone: string; onClose: () => void; onSaved: (a: SavedAddress) => void;
}) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LMap | null>(null);
  const geoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pos, setPos] = useState(edit?.coordinates ?? KELAKAM);
  const [located, setLocated] = useState(edit ? edit.address : "");
  const [locating, setLocating] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Geo[]>([]);
  const [f, setF] = useState(() => ({
    label: edit?.label ?? "Home",
    house: edit?.house ?? "",
    area: edit?.area ?? "",
    city: edit?.city ?? "",
    pin: edit?.pin ?? "",
    state: edit?.state ?? "Kerala",
    name: edit?.name ?? defaultName,
    phone: (edit?.phone ?? defaultPhone ?? "").replace(/\D/g, "").slice(-10),
    deliveryInstructions: edit?.deliveryInstructions ?? "",
  }));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  // Fill phone from sign-up if we have nothing yet.
  useEffect(() => {
    if (f.phone) return;
    try { const p = localStorage.getItem("dd_phone"); if (p) set("phone", p); } catch { /* ignore */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Lock page scroll and close on Escape.
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", k); };
  }, [onClose]);

  // Map with a fixed centre pin.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapEl.current || mapRef.current) return;
      const map = L.map(mapEl.current, { zoomControl: true, attributionControl: true }).setView([pos.lat, pos.lng], 17);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
      map.on("moveend", () => {
        const c = map.getCenter();
        setPos({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) });
        if (geoTimer.current) clearTimeout(geoTimer.current);
        geoTimer.current = setTimeout(() => reverse(c.lat, c.lng), 600);
      });
      mapRef.current = map;
      if (!edit) reverse(pos.lat, pos.lng);
    })();
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; if (geoTimer.current) clearTimeout(geoTimer.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function reverse(lat: number, lng: number) {
    try {
      const r = await fetch(`${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`, { headers: { "Accept-Language": "en" } });
      const g: Geo = await r.json();
      setLocated(g.display_name ?? "");
      const parts = fromGeo(g.address);
      setF((x) => ({ ...x, area: parts.area || x.area, city: parts.city || x.city, pin: parts.pin || x.pin, state: STATES.includes(parts.state) ? parts.state : x.state }));
    } catch { /* offline: the customer can type the details */ }
  }

  // Place search (India only).
  useEffect(() => {
    const s = q.trim();
    if (s.length < 3) { setResults([]); return; }
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`${NOMINATIM}/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=5&q=${encodeURIComponent(s)}`, { headers: { "Accept-Language": "en" } });
        setResults(await r.json());
      } catch { setResults([]); }
    }, 450);
    return () => clearTimeout(t);
  }, [q]);

  function pickResult(g: Geo) {
    setResults([]);
    setQ("");
    mapRef.current?.setView([+g.lat, +g.lon], 17);
  }

  function useGps() {
    if (!navigator.geolocation) return setErr("Location isn't available in this browser. Move the map to your house instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLocating(false); mapRef.current?.setView([p.coords.latitude, p.coords.longitude], 18); },
      () => { setLocating(false); setErr("We couldn't get your location. Allow location access, or move the map to your house."); },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!f.house.trim()) return setErr("Enter the house / flat and street.");
    if (!f.city.trim()) return setErr("Enter the city.");
    if (!/^\d{6}$/.test(f.pin)) return setErr("Enter a 6-digit PIN code.");
    if (!f.name.trim()) return setErr("Enter the receiver's name.");
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setErr("Enter a valid 10-digit mobile number.");
    setBusy(true);
    try {
      const payload = { ...f, phone: `+91${f.phone}`, lat: pos.lat, lng: pos.lng };
      const r = edit
        ? await api<{ address: SavedAddress }>(`/api/me/addresses/${edit.id}`, { method: "PATCH", body: payload })
        : await api<{ address: SavedAddress }>("/api/me/addresses", { body: payload });
      onSaved(r.address);
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="sheet-scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={edit ? "Edit address" : "Add a new address"}>
        <div className="sheet__grip" />
        <div className="sheet__head">
          <h2 style={{ fontSize: "1.125rem" }}>{edit ? "Edit address" : "Add a new address"}</h2>
          <button className="hdr__icon" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <form className="sheet__body stack" onSubmit={save} noValidate>
          <div>
            <div className="search">
              <Icon name="search" size={20} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for your area, street or landmark" aria-label="Search for a place" autoComplete="off" />
            </div>
            {results.length > 0 && (
              <ul className="results">
                {results.map((g) => <li key={`${g.lat},${g.lon}`}><button type="button" onClick={() => pickResult(g)}>{g.display_name}</button></li>)}
              </ul>
            )}
          </div>

          <div className="map">
            <div ref={mapEl} className="map__el" />
            <span className="map__tip">Move the map to place the pin on your house</span>
            <span className="map__pin"><svg width="38" height="38" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg></span>
            <button type="button" className="map__gps" onClick={useGps} disabled={locating}><Icon name="gps" size={16} />{locating ? "Finding you…" : "Use my current location"}</button>
          </div>
          {located && <p className="located"><Icon name="pin" size={16} />{located}</p>}

          <div className="seg" role="radiogroup" aria-label="Save as">
            {["Home", "Work", "Other"].map((l) => (
              <button key={l} type="button" role="radio" aria-checked={f.label === l} className={f.label === l ? "is-on" : ""} onClick={() => set("label", l)}>{l}</button>
            ))}
          </div>

          <div className="fgrid">
            <label className="field full">House / flat / building and street *<input value={f.house} onChange={(e) => set("house", e.target.value)} autoComplete="address-line1" maxLength={150} /></label>
            <label className="field full">Area / locality<input value={f.area} onChange={(e) => set("area", e.target.value)} autoComplete="address-line2" maxLength={120} /></label>
            <label className="field">City *<input value={f.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" maxLength={80} /></label>
            <label className="field">PIN code *<input value={f.pin} onChange={(e) => set("pin", e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="postal-code" /></label>
            <label className="field full">State
              <select value={f.state} onChange={(e) => set("state", e.target.value)} autoComplete="address-level1">
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="field">Receiver&apos;s name *<input value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" maxLength={60} /></label>
            <label className="field">Phone *
              <span className="prefix"><span>+91</span><input type="tel" inputMode="numeric" value={f.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))} autoComplete="tel-national" /></span>
            </label>
            <label className="field full">Directions for the rider <small>(optional)</small><input value={f.deliveryInstructions} onChange={(e) => set("deliveryInstructions", e.target.value)} placeholder="e.g. Blue gate opposite the temple" maxLength={300} /></label>
          </div>

          {err && <p className="alert" role="alert">{err}</p>}
          <button className="btn btn--block" disabled={busy}>{busy ? "Saving…" : "Save address"}</button>
        </form>
      </div>
    </>
  );
}
