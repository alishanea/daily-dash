import { inr } from "@/lib/client";

export type Price = {
  itemSubtotal: number; itemDiscount: number; deliveryFee: number; platformFee: number; surgeFee: number; taxAmount: number; customerTotal: number; distanceKm: number;
};

export default function PriceBreakdown({ p }: { p: Price }) {
  return (
    <table className="breakdown">
      <tbody>
        <tr><td>Item total (MRP)</td><td>{inr(p.itemSubtotal)}</td></tr>
        {p.itemDiscount > 0 && <tr><td>Store discount</td><td style={{ color: "var(--ok)" }}>−{inr(p.itemDiscount)}</td></tr>}
        <tr><td>Delivery fee <span className="muted small">({p.distanceKm} km)</span></td><td>{inr(p.deliveryFee)}</td></tr>
        <tr><td>Platform fee</td><td>{inr(p.platformFee)}</td></tr>
        {p.surgeFee > 0 && <tr><td>High-demand fee</td><td>{inr(p.surgeFee)}</td></tr>}
        <tr className="total"><td>To pay</td><td>{inr(p.customerTotal)}</td></tr>
        {p.taxAmount > 0 && <tr><td colSpan={2} className="muted small">Includes taxes of {inr(p.taxAmount)} in item prices</td></tr>}
      </tbody>
    </table>
  );
}
