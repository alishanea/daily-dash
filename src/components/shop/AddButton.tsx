"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cartStore, useCart } from "@/lib/client";

export type AddItem = {
  productId: string;
  handle: string;
  title: string;
  variant: string;
  merchantId: string;
  merchantName: string;
  price: number;
  mrp: number;
  image: string;
  maxQty: number;
};

/** Blinkit-style "Add" that turns into a − n + stepper once the item is in the cart. */
export function AddButton({ item, options, large }: { item: AddItem; options?: boolean; large?: boolean }) {
  const cart = useCart();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (options) return <Link className="add" href={`/products/${item.handle}`}>Options</Link>;
  const line = mounted ? cart.lines.find((l) => l.productId === item.productId) : undefined;
  if (line) {
    return (
      <span className={`stepper ${large ? "stepper--lg" : ""}`}>
        <button type="button" aria-label={`Remove one ${item.title}`} onClick={() => cartStore.setQty(item.productId, line.quantity - 1)}>−</button>
        <span aria-live="polite">{line.quantity}</span>
        <button type="button" aria-label={`Add one more ${item.title}`} disabled={line.quantity >= item.maxQty} onClick={() => cartStore.setQty(item.productId, line.quantity + 1)}>+</button>
      </span>
    );
  }
  return (
    <button type="button" className={large ? "btn" : "add"} style={large ? { flex: 1 } : undefined} onClick={() => cartStore.add(item)} aria-label={`Add ${item.title} to cart`}>
      {large ? "Add to cart" : "Add"}
    </button>
  );
}
