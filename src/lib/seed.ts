import type { DB, Product, Inventory, Category } from "./types";

const now = () => new Date().toISOString();

// Kelakam, Kannur approx. coordinates
const KELAKAM = { lat: 11.9089, lng: 75.8017 };

function cat(id: string, merchantId: string, name: string, displayOrder: number): Category {
  return { id, merchantId, name, displayOrder };
}

function prod(
  id: string, merchantId: string, sku: string, name: string, categoryId: string, unit: string,
  price: number, mrp: number, image: string, taxRatePct = 0, description = "",
): Product {
  return {
    id, merchantId, externalProductId: `ERP-${sku}`, sku, name, description, categoryId, unit,
    image, price, mrp, taxRatePct, status: "active",
  };
}

export function buildSeed(): DB {
  const t = now();
  const products: Product[] = [
    prod("p1", "m1", "RICE5", "Matta Rice", "c1", "5 kg", 285, 310, "/images/products/prod_rice.jpg", 0, "Kerala matta rice, parboiled."),
    prod("p2", "m1", "MILK05", "Toned Milk", "c2", "500 ml", 27, 27, "/images/products/prod_milk.jpg", 0),
    prod("p3", "m1", "EGG12", "Farm Eggs", "c2", "12 pcs", 84, 90, "/images/products/prod_eggs.jpg", 0),
    prod("p4", "m1", "BAN1", "Nendran Banana", "c3", "1 kg", 68, 75, "/images/products/prod_bananas.jpg", 0),
    prod("p5", "m1", "TOM1", "Tomatoes", "c3", "1 kg", 36, 40, "/images/products/prod_tomatoes.jpg", 0),
    prod("p6", "m1", "CHK1", "Fresh Chicken (curry cut)", "c4", "1 kg", 220, 240, "/images/products/prod_chicken.jpg", 0),
    prod("p7", "m1", "ATTA5", "Whole Wheat Atta", "c1", "5 kg", 245, 260, "/images/cat_grocery.jpg", 5),
    prod("p8", "m1", "OIL1", "Coconut Oil", "c1", "1 L", 210, 230, "/images/cat_supermarkets.jpg", 5),
    prod("p9", "m2", "PAR2", "Kerala Parotta", "c5", "2 pcs", 30, 30, "/images/products/prod_parotta.jpg", 5, "Flaky layered parotta."),
    prod("p10", "m2", "BCURRY", "Beef Curry", "c6", "1 plate", 140, 140, "/images/cat_restaurants.jpg", 5),
    prod("p11", "m2", "CHKBIR", "Chicken Biriyani", "c7", "1 plate", 170, 170, "/images/products/prod_chicken.jpg", 5, "Thalassery-style dum biriyani."),
    prod("p12", "m2", "FISHFRY", "Fish Fry", "c6", "1 pc", 120, 120, "/images/cat_meat_fish.jpg", 5),
    prod("p13", "m2", "CAKE", "Plum Cake Slice", "c8", "1 slice", 60, 60, "/images/products/prod_cake.jpg", 5),
  ];
  const stock: Record<string, number> = { p1: 40, p2: 60, p3: 25, p4: 18, p5: 4, p6: 10, p7: 0, p8: 22, p9: 200, p10: 30, p11: 25, p12: 15, p13: 12 };
  const inventory: Inventory[] = products.map((p) => ({
    productId: p.id, merchantId: p.merchantId, availableQuantity: stock[p.id],
    stockStatus: stock[p.id] === 0 ? "out_of_stock" : stock[p.id] < 5 ? "low" : "in_stock",
    sourceUpdatedAt: t, syncedAt: t,
  }));

  return {
    seq: 1000,
    users: [
      { id: "u-admin", phone: "9000000001", name: "DailyDash Admin", role: "admin", status: "active", createdAt: t },
      { id: "u-m1", phone: "9000000002", name: "Kelakam Supermarket Ops", role: "merchant_manager", status: "active", merchantId: "m1", createdAt: t },
      { id: "u-m2", phone: "9000000003", name: "Malabar Kitchen Ops", role: "merchant_manager", status: "active", merchantId: "m2", createdAt: t },
      { id: "u-r1", phone: "9000000004", name: "Rider Arun", role: "rider", status: "active", createdAt: t },
      { id: "u-r2", phone: "9000000005", name: "Rider Fasil", role: "rider", status: "active", createdAt: t },
      { id: "u-c1", phone: "9000000006", name: "Demo Customer", role: "customer", status: "active", createdAt: t },
    ],
    addresses: [
      { id: "a1", userId: "u-c1", label: "Home", address: "Near Bus Stand, Kelakam, Kannur 670674", coordinates: { lat: 11.9125, lng: 75.8090 }, deliveryInstructions: "Call on arrival", isDefault: true },
    ],
    zones: [{ id: "z1", name: "Kelakam & nearby", center: KELAKAM, radiusKm: 8, active: true }],
    merchants: [
      {
        id: "m1", name: "Kelakam Supermarket", type: "supermarket", address: "Main Road, Kelakam",
        coordinates: KELAKAM, hours: { open: "00:00", close: "23:59" }, status: "active", pausedByAdmin: false,
        serviceZoneId: "z1", minOrderValue: 99, responseWindowMin: 5, commissionRatePct: 2, stockBufferQty: 1,
        image: "/images/cat_supermarkets.jpg",
      },
      {
        id: "m2", name: "Malabar Kitchen", type: "restaurant", address: "Iritty Road, Kelakam",
        coordinates: { lat: 11.9050, lng: 75.7975 }, hours: { open: "00:00", close: "23:59" }, status: "active", pausedByAdmin: false,
        serviceZoneId: "z1", minOrderValue: 79, responseWindowMin: 5, commissionRatePct: 2, stockBufferQty: 0,
        image: "/images/cat_restaurants.jpg",
      },
    ],
    integrations: [
      {
        id: "i1", merchantId: "m1", vendor: "Prostack (pending vendor API access)", version: "unknown", mode: "api_polling",
        status: "healthy", secretReference: "ERP_M1_API_KEY", lastSuccessAt: t, lastSyncAttemptAt: t, staleAfterMin: 30,
        supportsOrderInjection: true,
      },
      {
        id: "i2", merchantId: "m2", vendor: "Restaurant POS (unknown)", version: "unknown", mode: "csv_fallback",
        status: "healthy", secretReference: "", lastSuccessAt: t, lastSyncAttemptAt: t, staleAfterMin: 24 * 60,
        supportsOrderInjection: false,
      },
    ],
    categories: [
      cat("c1", "m1", "Staples & Oils", 1), cat("c2", "m1", "Dairy & Eggs", 2), cat("c3", "m1", "Fruits & Vegetables", 3),
      cat("c4", "m1", "Meat & Fish", 4), cat("c5", "m2", "Breads", 1), cat("c6", "m2", "Curries & Fry", 2),
      cat("c7", "m2", "Biriyani", 3), cat("c8", "m2", "Desserts", 4),
    ],
    products,
    inventory,
    pricing: {
      slabs: [
        { minKm: 0, maxKm: 2, fee: 20 }, { minKm: 2, maxKm: 4, fee: 30 },
        { minKm: 4, maxKm: 6, fee: 40 }, { minKm: 6, maxKm: 8, fee: 50 },
      ],
      maxDistanceKm: 8, platformFee: 5, surgeLevels: [0, 5, 10], activeSurge: 0, surgeCap: 10,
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
