import type { DB, Product, Inventory, Category } from "./types";
import catalog from "@/data/catalog.json";

const now = () => new Date().toISOString();

// Kelakam, Kannur approx. coordinates
const KELAKAM = { lat: 11.9089, lng: 75.8017 };
const START_STOCK = 100;

/** Seed built from the real DailyDash catalogue (src/data/catalog.json). */
export function buildSeed(): DB {
  const t = now();

  const categories: Category[] = catalog.collections
    .filter((c) => !("parent" in c && c.parent) && c.merchantId)
    .map((c) => ({ id: c.handle, merchantId: c.merchantId as string, name: c.title, displayOrder: c.order }));

  const products: Product[] = catalog.products.flatMap((p) =>
    p.variants.map((v) => ({
      id: v.id,
      merchantId: p.merchantId,
      externalProductId: `SKU-${v.id}`,
      handle: p.handle,
      variantLabel: v.label || undefined,
      sku: v.id.toUpperCase(),
      name: p.title,
      description: p.description,
      categoryId: p.collections[0] ?? "",
      unit: v.label,
      image: p.images[0] ?? "",
      price: v.price,
      mrp: v.mrp,
      // Prices include GST. Restaurant food 5%; groceries vary by item (CA to confirm).
      taxRatePct: p.merchantId === "m2" ? 5 : 0,
      status: "active" as const,
    })),
  );

  const inventory: Inventory[] = products.map((p) => ({
    productId: p.id, merchantId: p.merchantId, availableQuantity: START_STOCK, stockStatus: "in_stock",
    sourceUpdatedAt: t, syncedAt: t,
  }));

  return {
    seq: 1000,
    users: [
      { id: "u-admin", phone: "9000000001", name: "DailyDash Admin", role: "admin", status: "active", createdAt: t },
      { id: "u-m1", phone: "9000000002", name: "Day2Day Supermarket Ops", role: "merchant_manager", status: "active", merchantId: "m1", createdAt: t },
      { id: "u-m2", phone: "9000000003", name: "Maakku's Grillex Ops", role: "merchant_manager", status: "active", merchantId: "m2", createdAt: t },
      { id: "u-r1", phone: "9000000004", name: "Rider Arun", role: "rider", status: "active", createdAt: t },
      { id: "u-r2", phone: "9000000005", name: "Rider Fasil", role: "rider", status: "active", createdAt: t },
      { id: "u-c1", phone: "9000000006", name: "Demo Customer", role: "customer", status: "active", createdAt: t },
    ],
    addresses: [
      {
        id: "a1", userId: "u-c1", label: "Home", name: "Demo Customer", phone: "+919000000006", house: "Near Bus Stand",
        area: "Kelakam", city: "Kelakam", pin: "670674", state: "Kerala",
        address: "Near Bus Stand, Kelakam, Kelakam 670674, Kerala", coordinates: { lat: 11.9125, lng: 75.809 },
        deliveryInstructions: "", isDefault: true,
      },
    ],
    // No delivery-area restriction is shown to customers; the zone is wide.
    zones: [{ id: "z1", name: "DailyDash delivery area", center: KELAKAM, radiusKm: 500, active: true }],
    merchants: [
      {
        id: "m1", name: "Day2Day Supermarket", type: "supermarket", address: "Kelakam, Kannur, Kerala",
        coordinates: KELAKAM, hours: { open: "00:00", close: "23:59" }, status: "active", pausedByAdmin: false,
        serviceZoneId: "z1", minOrderValue: 0, responseWindowMin: 5, commissionRatePct: 2, stockBufferQty: 0,
        image: "/img/c/day2day-supermarket.webp",
      },
      {
        id: "m2", name: "Maakku's Grillex", type: "restaurant", address: "Kelakam, Kannur, Kerala",
        coordinates: { lat: 11.905, lng: 75.7975 }, hours: { open: "00:00", close: "23:59" }, status: "active", pausedByAdmin: false,
        serviceZoneId: "z1", minOrderValue: 0, responseWindowMin: 5, commissionRatePct: 2, stockBufferQty: 0,
        image: "/img/c/maakkus-grillex.webp",
      },
    ],
    integrations: [
      {
        id: "i1", merchantId: "m1", vendor: "Day2Day billing (pending vendor API access)", version: "unknown", mode: "csv_fallback",
        status: "healthy", secretReference: "ERP_M1_API_KEY", lastSuccessAt: t, lastSyncAttemptAt: t, staleAfterMin: 365 * 24 * 60,
        supportsOrderInjection: false,
      },
      {
        id: "i2", merchantId: "m2", vendor: "Grillex POS (unknown)", version: "unknown", mode: "csv_fallback",
        status: "healthy", secretReference: "", lastSuccessAt: t, lastSyncAttemptAt: t, staleAfterMin: 365 * 24 * 60,
        supportsOrderInjection: false,
      },
    ],
    categories,
    products,
    inventory,
    pricing: {
      // Delivery is included in the product price: no delivery, platform or surge fee for customers.
      slabs: [{ minKm: 0, maxKm: 1000, fee: 0 }],
      maxDistanceKm: 1000, platformFee: 0, surgeLevels: [0], activeSurge: 0, surgeCap: 0,
      riderBasePayout: 20, riderPerKm: 5, gatewayFeePct: 2, roadDistanceFactor: 1.3, updatedAt: t,
    },
    orders: [], orderItems: [], statusEvents: [], deliveries: [],
    riders: [
      { id: "r1", userId: "u-r1", availability: "online", verificationStatus: "verified", vehicle: "Scooter KL-58" },
      { id: "r2", userId: "u-r2", availability: "offline", verificationStatus: "verified", vehicle: "Bike KL-78" },
    ],
    payments: [], settlements: [], integrationEvents: [], auditLogs: [], otps: [], productReports: [],
    supportContact: { phone: "+91 90000 00000", whatsapp: "919000000000", email: "support@dailydash.example" },
  };
}
