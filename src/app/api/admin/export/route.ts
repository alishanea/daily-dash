import { route, csvResponse } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { read, HttpError } from "@/lib/db";

// ADM-09: export order, sales, rider and settlement reports
export const GET = route(async (req) => {
  await requireRole("admin");
  const db = read();
  const type = new URL(req.url).searchParams.get("type");
  const merchantName = (id: string) => db.merchants.find((m) => m.id === id)?.name ?? id;
  switch (type) {
    case "orders":
      return csvResponse("dailydash-orders", [
        ["order_id", "created_at", "merchant", "status", "payment_method", "payment_status", "item_subtotal", "item_discount", "delivery_fee", "platform_fee", "surge_fee", "tax_included", "customer_total", "merchant_commission", "merchant_payable", "rider_payable", "gateway_fee", "platform_gross_revenue", "distance_km", "external_order_id", "integration_state", "settlement_status"],
        ...db.orders.map((o) => {
          const p = o.priceSnapshot;
          return [o.id, o.createdAt, merchantName(o.merchantId), o.status, o.paymentMethod, o.paymentStatus, p.itemSubtotal, p.itemDiscount, p.deliveryFee, p.platformFee, p.surgeFee, p.taxAmount, p.customerTotal, p.merchantCommission, p.merchantPayable, p.riderPayable, p.paymentGatewayFee, p.platformGrossRevenue, p.distanceKm, o.externalOrderId, o.integrationState, o.settlementStatus];
        }),
      ]);
    case "sales":
      return csvResponse("dailydash-item-sales", [
        ["order_id", "merchant", "sku_external_id", "item", "quantity", "unit_price", "line_total", "order_status"],
        ...db.orderItems.map((i) => {
          const o = db.orders.find((x) => x.id === i.orderId)!;
          return [i.orderId, merchantName(o.merchantId), i.externalProductId, i.nameSnapshot, i.quantity, i.unitPrice, i.lineTotal, o.status];
        }),
      ]);
    case "riders":
      return csvResponse("dailydash-rider-deliveries", [
        ["delivery_id", "order_id", "rider", "status", "assigned_at", "picked_up_at", "delivered_at", "otp_verified", "distance_km", "payout", "note"],
        ...db.deliveries.map((d) => {
          const o = db.orders.find((x) => x.id === d.orderId)!;
          const r = db.riders.find((x) => x.id === d.riderId);
          const u = r && db.users.find((x) => x.id === r.userId);
          return [d.id, d.orderId, u?.name, d.status, d.assignedAt, d.pickedUpAt, d.deliveredAt, d.otpVerified, o.priceSnapshot.distanceKm, d.status === "DELIVERED" ? o.priceSnapshot.riderPayable : 0, d.note];
        }),
      ]);
    case "settlements":
      return csvResponse("dailydash-settlements", [
        ["settlement_id", "party_type", "party", "period", "amount", "status", "transaction_reference", "order_ids"],
        ...db.settlements.map((s) => [s.id, s.partyType, s.partyType === "merchant" ? merchantName(s.partyId) : s.partyId, s.period, s.amount, s.status, s.transactionReference, s.orderIds.join(" ")]),
      ]);
    case "audit":
      return csvResponse("dailydash-audit", [["timestamp", "actor", "action", "entity_type", "entity_id"], ...db.auditLogs.map((l) => [l.timestamp, l.actorId, l.action, l.entityType, l.entityId])]);
    default:
      throw new HttpError(400, "type must be orders, sales, riders, settlements or audit");
  }
});
