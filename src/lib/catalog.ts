import "server-only";
import catalog from "@/data/catalog.json";
import { read } from "./db";

export type Group = "groceries" | "food";

export interface Variant { id: string; label: string; price: number; mrp: number; available: boolean; maxQty: number }
export interface ProductCard {
  handle: string;
  title: string;
  merchantId: string;
  merchantName: string;
  group: Group;
  description: string;
  images: string[];
  collections: string[];
  rank: number;
  variants: Variant[];
  price: number; // lowest price
  mrp: number; // MRP of the lowest-priced variant
  hasOptions: boolean;
  available: boolean;
}
export interface Collection { handle: string; title: string; group: Group | null; merchantId: string | null; image: string; count: number; parent?: boolean }

export const MERCHANTS = catalog.merchants;

/** Live view of the catalogue: prices, stock and status come from the database. */
export function getProducts(): ProductCard[] {
  const db = read();
  return catalog.products
    .map((p) => {
      const m = db.merchants.find((x) => x.id === p.merchantId);
      const variants: Variant[] = p.variants.flatMap((v) => {
        const row = db.products.find((x) => x.id === v.id);
        if (!row) return [];
        const inv = db.inventory.find((i) => i.productId === v.id);
        const qty = inv?.availableQuantity ?? 0;
        const open = !!m && m.status === "active" && !m.pausedByAdmin;
        return [{ id: v.id, label: v.label, price: row.price, mrp: row.mrp, available: open && row.status === "active" && qty > 0, maxQty: Math.min(qty, 50) }];
      });
      if (!variants.length) return null;
      const cheapest = [...variants].sort((a, b) => a.price - b.price)[0];
      return {
        handle: p.handle, title: p.title, merchantId: p.merchantId, merchantName: m?.name ?? "",
        group: (p.merchantId === "m1" ? "groceries" : "food") as Group,
        description: p.description, images: p.images, collections: p.collections, rank: p.rank,
        variants, price: cheapest.price, mrp: cheapest.mrp, hasOptions: variants.length > 1,
        available: variants.some((v) => v.available),
      };
    })
    .filter((p): p is ProductCard => p !== null);
}

export function getProduct(handle: string) {
  return getProducts().find((p) => p.handle === handle) ?? null;
}

export function getCollections(): Collection[] {
  const products = getProducts();
  return catalog.collections
    .map((c) => {
      const count = c.handle === "all"
        ? products.length
        : "parent" in c && c.parent
          ? products.filter((p) => p.merchantId === c.merchantId).length
          : products.filter((p) => p.collections.includes(c.handle)).length;
      return { handle: c.handle, title: c.title, group: c.group as Group | null, merchantId: c.merchantId, image: c.image, count, parent: "parent" in c ? !!c.parent : false, order: c.order };
    })
    .sort((a, b) => a.order - b.order)
    .map(({ order: _o, ...c }) => c);
}

export function getCollection(handle: string) {
  const c = getCollections().find((x) => x.handle === handle);
  if (!c) return null;
  const all = getProducts();
  const products = handle === "all" ? all : c.parent ? all.filter((p) => p.merchantId === c.merchantId) : all.filter((p) => p.collections.includes(handle));
  return { collection: c, products };
}

export function subCollections(group: Group) {
  return getCollections().filter((c) => c.group === group && !c.parent);
}

export function search(q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const cols = getCollections();
  return getProducts().filter((p) => {
    const hay = [p.title, p.description, p.merchantName, ...p.collections.map((h) => cols.find((c) => c.handle === h)?.title ?? "")].join(" ").toLowerCase();
    return s.split(/\s+/).every((w) => hay.includes(w));
  });
}

export const discountPct = (price: number, mrp: number) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
