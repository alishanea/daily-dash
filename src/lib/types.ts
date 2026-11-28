// Domain types — mirrors PRD §11 logical data model.

export type Role = "customer" | "merchant_operator" | "merchant_manager" | "rider" | "admin";

export interface User {
  id: string;
  phone: string;
  name: string;
  role: Role;
  status: "active" | "disabled";
  merchantId?: string; // merchant staff only
  email?: string;
  createdAt: string;
}

export interface Coordinates { lat: number; lng: number }

export interface CustomerAddress {
  id: string;
  userId: string;
  label: string;
  address: string;
  coordinates: Coordinates;
  deliveryInstructions: string;
  isDefault: boolean;
  // Structured parts (address = composed single line kept for riders/admin)
  name?: string;
  phone?: string;
  house?: string;
  area?: string;
  city?: string;
  pin?: string;
  state?: string;
}

export interface ServiceZone {
  id: string;
  name: string;
  center: Coordinates;
  radiusKm: number;
  active: boolean;
}

export interface OperatingHours { open: string; close: string } // "08:00", "22:00"

export interface Merchant {
  id: string;
  name: string;
  type: "supermarket" | "restaurant";
  address: string;
  coordinates: Coordinates;
  hours: OperatingHours;
  status: "active" | "paused" | "closed";
  pausedByAdmin: boolean;
  serviceZoneId: string;
  minOrderValue: number;
  responseWindowMin: number; // merchant acceptance window
  commissionRatePct: number; // merchant-funded commission/discount (commercial assumption)
  stockBufferQty: number; // applied when ERP cannot validate in real time
  image: string;
}

export type IntegrationMode = "api_webhook" | "api_polling" | "connector" | "csv_fallback";

export interface MerchantIntegration {
  id: string;
  merchantId: string;
  vendor: string;
  version: string;
  mode: IntegrationMode;
  status: "healthy" | "degraded" | "down" | "not_configured";
  secretReference: string; // env var NAME only — never the secret itself
  lastSuccessAt: string | null;
  lastSyncAttemptAt: string | null;
  staleAfterMin: number;
  supportsOrderInjection: boolean;
}

export interface Category {
  id: string;
  merchantId: string;
  name: string;
  displayOrder: number;
}

export interface Product {
  id: string;
  merchantId: string;
  externalProductId: string;
  handle?: string; // product page handle; several variants share one handle
  variantLabel?: string; // e.g. "Half" for food sizes
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  unit: string;
  image: string;
  price: number;
  mrp: number;
  taxRatePct: number;
  status: "active" | "paused";
}

export interface Inventory {
  productId: string;
  merchantId: string;
  availableQuantity: number;
  stockStatus: "in_stock" | "low" | "out_of_stock";
  sourceUpdatedAt: string;
  syncedAt: string;
}

export interface PricingConfig {
  slabs: { minKm: number; maxKm: number; fee: number }[];
  maxDistanceKm: number;
  platformFee: number;
  surgeLevels: number[]; // allowed surge amounts e.g. [0,5,10]
  activeSurge: number; // current surge add-on, must be one of surgeLevels
  surgeCap: number;
  riderBasePayout: number;
  riderPerKm: number;
  gatewayFeePct: number;
  roadDistanceFactor: number; // straight-line → road approximation until routing provider selected
  updatedAt: string;
}

export type OrderStatus =
  | "PENDING_VALIDATION"
  | "PENDING_MERCHANT"
  | "CONFIRMED"
  | "PREPARING"
  | "READY_FOR_PICKUP"
  | "RIDER_ASSIGNED"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CLOSED"
  | "REJECTED"
  | "CANCELLED"
  | "EXPIRED"
  | "FAILED"
  | "CANCEL_REQUESTED"
  | "DELIVERY_EXCEPTION"
  | "RETURNED";

export type PaymentStatus = "COD_PENDING" | "COD_COLLECTED" | "PAID" | "FAILED" | "REFUND_PENDING" | "REFUNDED" | "NOT_REQUIRED";

export interface PriceSnapshot {
  itemSubtotal: number;
  itemDiscount: number;
  merchantCommission: number;
  deliveryFee: number;
  platformFee: number;
  surgeFee: number;
  taxAmount: number; // inclusive taxes contained in item prices
  customerTotal: number;
  riderPayable: number;
  merchantPayable: number;
  paymentGatewayFee: number;
  platformGrossRevenue: number;
  distanceKm: number;
}

export interface Order {
  id: string; // DailyDash order id, e.g. DD-1001
  customerId: string;
  merchantId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: "COD" | "ONLINE";
  addressSnapshot: CustomerAddress;
  priceSnapshot: PriceSnapshot;
  externalOrderId: string | null;
  erpAckAt: string | null;
  integrationState: "not_sent" | "pending" | "acknowledged" | "failed" | "fallback_queue";
  idempotencyKey: string;
  deliveryOtp: string;
  note?: string; // customer's order note
  rejectReason?: string;
  cancelReason?: string;
  settlementStatus: "unsettled" | "settled";
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  externalProductId: string;
  nameSnapshot: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  taxRatePct: number;
  lineTotal: number;
}

export interface OrderStatusEvent {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actorId: string;
  source: "customer" | "merchant" | "rider" | "admin" | "erp" | "system";
  timestamp: string;
  note?: string;
}

export interface Delivery {
  id: string;
  orderId: string;
  riderId: string;
  status: "ASSIGNED" | "ACCEPTED" | "DECLINED" | "ARRIVED_PICKUP" | "PICKED_UP" | "OUT_FOR_DELIVERY" | "DELIVERED" | "REASSIGNED" | "EXCEPTION";
  assignedAt: string;
  arrivedPickupAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  otpVerified: boolean;
  note?: string;
}

export interface Rider {
  id: string;
  userId: string;
  availability: "online" | "offline";
  verificationStatus: "verified" | "pending";
  vehicle: string;
}

export interface Payment {
  id: string;
  orderId: string;
  providerReference: string | null;
  method: "COD" | "ONLINE";
  amount: number;
  status: PaymentStatus;
  refundReference?: string;
  updatedAt: string;
}

export interface Settlement {
  id: string;
  partyType: "merchant" | "rider";
  partyId: string;
  period: string;
  amount: number;
  orderIds: string[];
  status: "pending" | "paid";
  transactionReference?: string;
  createdAt: string;
}

export interface IntegrationEvent {
  id: string;
  merchantId: string;
  integrationId: string;
  direction: "inbound" | "outbound";
  eventType: string;
  externalId: string | null;
  orderId?: string;
  payloadSummary: string;
  status: "processed" | "pending_retry" | "dead_letter" | "duplicate_ignored" | "failed";
  retryCount: number;
  nextRetryAt?: string;
  error?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface OtpRequest { phone: string; codeHash: string; expiresAt: string; attempts: number }

export interface ProductReport { id: string; merchantId: string; productId: string; note: string; createdAt: string; resolved: boolean }

export interface DB {
  seq: number;
  users: User[];
  addresses: CustomerAddress[];
  zones: ServiceZone[];
  merchants: Merchant[];
  integrations: MerchantIntegration[];
  categories: Category[];
  products: Product[];
  inventory: Inventory[];
  pricing: PricingConfig;
  orders: Order[];
  orderItems: OrderItem[];
  statusEvents: OrderStatusEvent[];
  deliveries: Delivery[];
  riders: Rider[];
  payments: Payment[];
  settlements: Settlement[];
  integrationEvents: IntegrationEvent[];
  auditLogs: AuditLog[];
  otps: OtpRequest[];
  productReports: ProductReport[];
  supportContact: { phone: string; whatsapp: string; email: string };
  newsletter?: { email: string; createdAt: string }[];
  contactMessages?: { id: string; name: string; email: string; phone: string; message: string; createdAt: string }[];
}
