"use client";
import { usePathname, useRouter } from "next/navigation";

export default function SortSelect({ value }: { value: string }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <label className="row small" style={{ gap: 8 }}>
      <span className="muted">Sort by</span>
      <select className="select" value={value} onChange={(e) => router.replace(`${path}?sort=${e.target.value}`, { scroll: false })}>
        <option value="featured">Featured</option>
        <option value="price-asc">Price, low to high</option>
        <option value="price-desc">Price, high to low</option>
        <option value="discount">Biggest discount</option>
        <option value="title-asc">Name, A to Z</option>
      </select>
    </label>
  );
}
