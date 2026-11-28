import "server-only";
import type { DB, MerchantIntegration } from "../types";
import { AdapterError, type CanonicalMerchantStatus, type ErpAdapter, type ExtCatalogueItem } from "./adapter";

/**
 * Sandbox adapter: simulates a vendor ERP using the merchant's current catalogue as the vendor's data.
 * Used until the real vendor (e.g. Prostack) provides API docs, sandbox credentials and written permission (PRD §7.1).
 * Admin can toggle `status = "down"` to exercise retry / dead-letter flows.
 */
class SandboxErpAdapter implements ErpAdapter {
  capabilities = { catalogue: true, inventory: true, validateCart: true, createOrder: true, orderStatus: true, cancellation: true };
  private static orders = new Map<string, string>(); // idempotencyKey → externalOrderId

  constructor(private db: DB, private integ: MerchantIntegration) {}

  private ensureUp() {
    if (this.integ.status === "down") throw new AdapterError("ERP unreachable (simulated outage)", true);
  }

  async fetchCatalogue(): Promise<ExtCatalogueItem[]> {
    this.ensureUp();
    const cats = new Map(this.db.categories.map((c) => [c.id, c.name]));
    return this.db.products
      .filter((p) => p.merchantId === this.integ.merchantId)
      .map((p) => ({
        externalProductId: p.externalProductId, sku: p.sku, name: p.name, category: cats.get(p.categoryId) ?? "Other",
        unit: p.unit, price: p.price, mrp: p.mrp, taxRatePct: p.taxRatePct, description: p.description, image: p.image,
        sourceUpdatedAt: new Date().toISOString(),
      }));
  }

  async fetchInventory() {
    this.ensureUp();
    return this.db.inventory
      .filter((i) => i.merchantId === this.integ.merchantId)
      .map((i) => {
        const p = this.db.products.find((x) => x.id === i.productId)!;
        return { externalProductId: p.externalProductId, quantity: i.availableQuantity, sourceUpdatedAt: new Date().toISOString() };
      });
  }

  async validateCart(lines: { externalProductId: string; quantity: number; expectedPrice: number }[]) {
    this.ensureUp();
    return {
      supported: true,
      lines: lines.map((l) => {
        const p = this.db.products.find((x) => x.externalProductId === l.externalProductId && x.merchantId === this.integ.merchantId);
        const inv = p && this.db.inventory.find((i) => i.productId === p.id);
        const qty = inv?.availableQuantity ?? 0;
        return { externalProductId: l.externalProductId, available: !!p && p.status === "active" && qty >= l.quantity, availableQty: qty, currentPrice: p?.price ?? 0 };
      }),
    };
  }

  async createOrder(req: { idempotencyKey: string }) {
    this.ensureUp();
    const existing = SandboxErpAdapter.orders.get(req.idempotencyKey);
    if (existing) return { externalOrderId: existing, acknowledged: true }; // vendor-side idempotency
    const ext = `ERP-SO-${Math.floor(Math.random() * 900000 + 100000)}`;
    SandboxErpAdapter.orders.set(req.idempotencyKey, ext);
    return { externalOrderId: ext, acknowledged: true };
  }

  async getOrderStatus(): Promise<CanonicalMerchantStatus> {
    this.ensureUp();
    return "UNKNOWN";
  }

  async requestCancellation() {
    this.ensureUp();
    return { accepted: true };
  }
}

/**
 * CSV catalogue import + merchant dashboard fallback (PRD §7.3). No live API:
 * catalogue comes from uploaded CSV; orders go to the merchant fallback queue; no live validation.
 */
class CsvFallbackAdapter implements ErpAdapter {
  capabilities = { catalogue: false, inventory: false, validateCart: false, createOrder: false, orderStatus: false, cancellation: false };
  async fetchCatalogue(): Promise<ExtCatalogueItem[]> { throw new AdapterError("CSV mode: use catalogue import", false); }
  async fetchInventory(): Promise<never[]> { throw new AdapterError("CSV mode: use catalogue import", false); }
  async validateCart() { return { supported: false, lines: [] }; }
  async createOrder(): Promise<never> { throw new AdapterError("Order injection not supported — use fallback queue", false); }
  async getOrderStatus(): Promise<CanonicalMerchantStatus> { return "UNKNOWN"; }
  async requestCancellation() { return { accepted: false, message: "Not supported" }; }
}

export function adapterFor(db: DB, integ: MerchantIntegration): ErpAdapter {
  if (integ.mode === "csv_fallback") return new CsvFallbackAdapter();
  // Real vendor adapters plug in here once vendor documentation and credentials are available,
  // reading secrets from process.env[integ.secretReference] — never from the DB or frontend.
  return new SandboxErpAdapter(db, integ);
}

/** Parses "sku,name,category,unit,price,mrp,tax_pct,stock" CSV. */
export function parseCatalogueCsv(text: string) {
  const rows = text.trim().split(/\r?\n/).map((r) => r.split(",").map((c) => c.trim()));
  const header = rows.shift()?.map((h) => h.toLowerCase()) ?? [];
  const need = ["sku", "name", "category", "unit", "price", "mrp", "tax_pct", "stock"];
  for (const n of need) if (!header.includes(n)) throw new Error(`CSV missing column: ${n}`);
  const idx = (n: string) => header.indexOf(n);
  return rows.filter((r) => r.length >= need.length).map((r, i) => {
    const price = Number(r[idx("price")]), mrp = Number(r[idx("mrp")]), tax = Number(r[idx("tax_pct")]), stock = Number(r[idx("stock")]);
    if ([price, mrp, tax, stock].some((n) => Number.isNaN(n) || n < 0)) throw new Error(`Invalid number on row ${i + 2}`);
    return { sku: r[idx("sku")], name: r[idx("name")], category: r[idx("category")], unit: r[idx("unit")], price, mrp, taxRatePct: tax, stock };
  });
}
