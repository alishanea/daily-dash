"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export class ApiError extends Error {
  constructor(message: string, public status: number, public data?: unknown) { super(message); }
}

export async function api<T = any>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const res = await fetch(url, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: opts.body ? { "content-type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error ?? "Request failed", res.status, json.data);
  return json as T;
}

/** Fetch + optional polling for live status (PRD: realtime via polling until Supabase Realtime is wired). */
export function useApi<T>(url: string | null, pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!url) return;
    try {
      setData(await api<T>(url));
      setError(null);
    } catch (e) {
      setError(e as ApiError);
    } finally {
      setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    load();
    if (!pollMs) return;
    const t = setInterval(load, pollMs);
    return () => clearInterval(t);
  }, [load, pollMs]);
  return { data, error, loading, reload: load };
}

// ---------- Single-merchant cart (PRD §5.2) ----------
export interface CartLine { productId: string; name: string; unit: string; price: number; mrp: number; image: string; quantity: number; maxQty: number }
export interface Cart { merchantId: string | null; merchantName: string | null; lines: CartLine[] }

const KEY = "dd_cart_v1";
const empty: Cart = { merchantId: null, merchantName: null, lines: [] };
let cache: Cart | null = null;
const listeners = new Set<() => void>();

function readCart(): Cart {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) || "null") ?? empty; } catch { cache = empty; }
  return cache!;
}
function writeCart(c: Cart) {
  cache = c;
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}

export const cartStore = {
  get: readCart,
  subscribe(l: () => void) { listeners.add(l); return () => listeners.delete(l); },
  /** Returns "conflict" when the item belongs to a different merchant than the current cart. */
  add(merchant: { id: string; name: string }, p: Omit<CartLine, "quantity">): "ok" | "conflict" {
    const c = readCart();
    if (c.merchantId && c.merchantId !== merchant.id && c.lines.length) return "conflict";
    const lines = [...c.lines];
    const i = lines.findIndex((l) => l.productId === p.productId);
    if (i >= 0) lines[i] = { ...lines[i], ...p, quantity: Math.min(lines[i].quantity + 1, p.maxQty) };
    else lines.push({ ...p, quantity: 1 });
    writeCart({ merchantId: merchant.id, merchantName: merchant.name, lines });
    return "ok";
  },
  setQty(productId: string, q: number) {
    const c = readCart();
    const lines = c.lines.map((l) => (l.productId === productId ? { ...l, quantity: q } : l)).filter((l) => l.quantity > 0);
    writeCart(lines.length ? { ...c, lines } : empty);
  },
  updatePrice(productId: string, price: number) {
    const c = readCart();
    writeCart({ ...c, lines: c.lines.map((l) => (l.productId === productId ? { ...l, price } : l)) });
  },
  clear() { writeCart(empty); },
};

export function useCart() {
  return useSyncExternalStore(cartStore.subscribe, cartStore.get, () => empty);
}

export const inr = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const STATUS_LABEL: Record<string, string> = {
  PENDING_VALIDATION: "Checking order",
  PENDING_MERCHANT: "Awaiting merchant confirmation",
  CONFIRMED: "Confirmed",
  PREPARING: "Being prepared",
  READY_FOR_PICKUP: "Ready for pickup",
  RIDER_ASSIGNED: "Rider assigned",
  PICKED_UP: "Picked up",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CLOSED: "Completed",
  REJECTED: "Rejected by merchant",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
  FAILED: "Failed",
  CANCEL_REQUESTED: "Cancellation requested",
  DELIVERY_EXCEPTION: "Delivery issue",
  RETURNED: "Returned",
};

export function statusTone(s: string) {
  if (["DELIVERED", "CLOSED", "CONFIRMED"].includes(s)) return "pill-ok";
  if (["REJECTED", "CANCELLED", "EXPIRED", "FAILED", "DELIVERY_EXCEPTION", "RETURNED"].includes(s)) return "pill-bad";
  if (["PENDING_MERCHANT", "PENDING_VALIDATION", "CANCEL_REQUESTED"].includes(s)) return "pill-warn";
  return "pill-info";
}

export const fmtTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
