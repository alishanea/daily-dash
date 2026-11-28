// Canonical ERP/POS adapter contract (PRD §7.4). Core order logic depends only on this interface.

export interface ExtCatalogueItem {
  externalProductId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  mrp: number;
  taxRatePct: number;
  description?: string;
  image?: string;
  sourceUpdatedAt: string;
}

export interface ExtInventory { externalProductId: string; quantity: number; sourceUpdatedAt: string }

export interface ExtCartLine { externalProductId: string; quantity: number; expectedPrice: number }

export interface CartValidation {
  supported: boolean; // false → adapter cannot validate live; caller applies stock buffer
  lines: { externalProductId: string; available: boolean; availableQty: number; currentPrice: number }[];
}

export interface ExtOrderRequest {
  idempotencyKey: string;
  dailyDashOrderId: string;
  lines: { externalProductId: string; name: string; quantity: number; unitPrice: number }[];
  customer: { name: string; phoneMasked: string; address: string; instructions: string };
  notes?: string;
}

/** Vendor status labels are mapped to canonical merchant states here — never leak vendor labels into core. */
export type CanonicalMerchantStatus = "ACCEPTED" | "REJECTED" | "PREPARING" | "READY" | "BILLED" | "UNKNOWN";

export interface ErpAdapter {
  readonly capabilities: { catalogue: boolean; inventory: boolean; validateCart: boolean; createOrder: boolean; orderStatus: boolean; cancellation: boolean };
  fetchCatalogue(): Promise<ExtCatalogueItem[]>;
  fetchInventory(): Promise<ExtInventory[]>;
  validateCart(lines: ExtCartLine[]): Promise<CartValidation>;
  createOrder(req: ExtOrderRequest): Promise<{ externalOrderId: string; acknowledged: boolean }>;
  getOrderStatus(externalOrderId: string): Promise<CanonicalMerchantStatus>;
  requestCancellation(externalOrderId: string, reason: string): Promise<{ accepted: boolean; message?: string }>;
}

export class AdapterError extends Error {
  constructor(message: string, public retryable: boolean) {
    super(message);
  }
}
