import type { Coordinates, DB, Merchant, PriceSnapshot, PricingConfig } from "./types";

const r2 = (n: number) => Math.round(n * 100) / 100;

export function haversineKm(a: Coordinates, b: Coordinates) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/**
 * Road distance. PRD §5.3 requires a routable provider; until one is selected (§17.2)
 * we approximate with straight-line × configurable road factor. Swap this function for the provider call.
 */
export function routeDistanceKm(cfg: PricingConfig, from: Coordinates, to: Coordinates) {
  return r2(haversineKm(from, to) * cfg.roadDistanceFactor);
}

export function deliveryFeeFor(cfg: PricingConfig, km: number): number | null {
  if (km > cfg.maxDistanceKm) return null;
  const slab = cfg.slabs.find((s) => km >= s.minKm && km < s.maxKm) ?? cfg.slabs.find((s) => km <= s.maxKm);
  return slab ? slab.fee : null;
}

export type Serviceability = { ok: true; distanceKm: number } | { ok: false; reason: string; distanceKm?: number };

export function checkServiceability(db: DB, merchant: Merchant, to: Coordinates): Serviceability {
  const zone = db.zones.find((z) => z.id === merchant.serviceZoneId);
  if (!zone || !zone.active) return { ok: false, reason: "Service zone is not active" };
  if (haversineKm(zone.center, to) > zone.radiusKm) return { ok: false, reason: `Address is outside the ${zone.name} service area` };
  const km = routeDistanceKm(db.pricing, merchant.coordinates, to);
  if (km > db.pricing.maxDistanceKm) return { ok: false, reason: `Address is ${km} km away (max ${db.pricing.maxDistanceKm} km)`, distanceKm: km };
  return { ok: true, distanceKm: km };
}

export function isMerchantOpen(m: Merchant, at = new Date()): { open: boolean; reason?: string } {
  if (m.pausedByAdmin) return { open: false, reason: "Merchant paused by DailyDash" };
  if (m.status === "paused") return { open: false, reason: "Merchant is not accepting online orders right now" };
  if (m.status === "closed") return { open: false, reason: "Merchant is temporarily closed" };
  // Operating hours evaluated in IST
  const ist = new Date(at.getTime() + (5.5 * 60 + at.getTimezoneOffset()) * 60_000);
  const hm = `${String(ist.getHours()).padStart(2, "0")}:${String(ist.getMinutes()).padStart(2, "0")}`;
  if (hm < m.hours.open || hm > m.hours.close) return { open: false, reason: `Open ${m.hours.open}–${m.hours.close}` };
  return { open: true };
}

export interface PricedLine { unitPrice: number; mrp: number; quantity: number; taxRatePct: number }

/** Builds the immutable financial snapshot stored on the order (PRD §9.1). */
export function computePrice(cfg: PricingConfig, merchant: Merchant, lines: PricedLine[], distanceKm: number, method: "COD" | "ONLINE"): PriceSnapshot {
  const itemSubtotal = r2(lines.reduce((s, l) => s + l.mrp * l.quantity, 0));
  const itemDiscount = r2(lines.reduce((s, l) => s + (l.mrp - l.unitPrice) * l.quantity, 0)); // merchant-funded MRP discount
  const net = r2(itemSubtotal - itemDiscount);
  // Prices are treated as tax-inclusive; we extract the contained tax for display (tax structure pending CA review).
  const taxAmount = r2(lines.reduce((s, l) => s + (l.unitPrice * l.quantity * l.taxRatePct) / (100 + l.taxRatePct), 0));
  const deliveryFee = deliveryFeeFor(cfg, distanceKm) ?? 0;
  const platformFee = cfg.platformFee;
  const surgeFee = Math.min(cfg.activeSurge, cfg.surgeCap);
  const customerTotal = r2(net + deliveryFee + platformFee + surgeFee);
  const merchantCommission = r2((net * merchant.commissionRatePct) / 100);
  const riderPayable = r2(cfg.riderBasePayout + cfg.riderPerKm * distanceKm);
  const paymentGatewayFee = method === "ONLINE" ? r2((customerTotal * cfg.gatewayFeePct) / 100) : 0;
  const merchantPayable = r2(net - merchantCommission);
  const platformGrossRevenue = r2(merchantCommission + deliveryFee + platformFee + surgeFee);
  return {
    itemSubtotal, itemDiscount, merchantCommission, deliveryFee, platformFee, surgeFee, taxAmount,
    customerTotal, riderPayable, merchantPayable, paymentGatewayFee, platformGrossRevenue, distanceKm,
  };
}
