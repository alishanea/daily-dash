import "server-only";
import { HttpError } from "./db";
import { num } from "./api";

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Normalises an Indian mobile number to +91XXXXXXXXXX. */
export function normalizePhone(v: unknown) {
  const d = String(v ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(d)) throw new HttpError(400, "Enter a valid 10-digit mobile number");
  return `+91${d}`;
}

/** Validates the address form and builds the single-line address riders and admins see. */
export function parseAddress(b: Record<string, unknown>) {
  const label = ["Home", "Work", "Other"].includes(String(b.label)) ? String(b.label) : "Home";
  const house = s(b.house, 150);
  const area = s(b.area, 120);
  const city = s(b.city, 80);
  const pin = s(b.pin, 6);
  const state = s(b.state, 60) || "Kerala";
  const name = s(b.name, 60);
  if (!house) throw new HttpError(400, "Enter the house / flat and street");
  if (!city) throw new HttpError(400, "Enter the city");
  if (!/^\d{6}$/.test(pin)) throw new HttpError(400, "Enter a 6-digit PIN code");
  if (!name) throw new HttpError(400, "Enter the receiver's name");
  const phone = normalizePhone(b.phone);
  const lat = num(b.lat, "Map pin latitude", -90, 90);
  const lng = num(b.lng, "Map pin longitude", -180, 180);
  const address = [house, area, `${city} ${pin}`, state].filter(Boolean).join(", ");
  return {
    label, name, phone, house, area, city, pin, state, address,
    coordinates: { lat, lng },
    deliveryInstructions: s(b.deliveryInstructions, 300),
  };
}
