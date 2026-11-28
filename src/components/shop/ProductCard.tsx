import Link from "next/link";
import type { ProductCard as P } from "@/lib/catalog";
import { AddButton } from "./AddButton";

const money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const pct = (price: number, mrp: number) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

export function Price({ price, mrp, from }: { price: number; mrp: number; from?: boolean }) {
  const off = pct(price, mrp);
  return (
    <span className="price">
      <b>{from ? "From " : ""}{money(price)}</b>
      {off > 0 && <><s>{money(mrp)}</s><span className="price__save">Save {off}%</span></>}
    </span>
  );
}

export default function ProductCard({ p, showSeller }: { p: P; showSeller?: boolean }) {
  const v = p.variants[0];
  const off = pct(p.price, p.mrp);
  return (
    <article className="pcard">
      <Link href={`/products/${p.handle}`} className="pcard__img" aria-label={p.title}>
        <img src={p.images[0]} alt={p.title} loading="lazy" />
        {off > 0 && <span className="pcard__badge">{off}% OFF</span>}
      </Link>
      <div className="pcard__body">
        {showSeller && <span className="pcard__seller">{p.merchantName}</span>}
        <Link href={`/products/${p.handle}`} className="pcard__title">{p.title}</Link>
        <div className="pcard__foot">
          <Price price={p.price} mrp={p.mrp} from={p.hasOptions} />
          {p.available ? (
            <AddButton
              options={p.hasOptions}
              item={{ productId: v.id, handle: p.handle, title: p.title, variant: v.label, merchantId: p.merchantId, merchantName: p.merchantName, price: v.price, mrp: v.mrp, image: p.images[0], maxQty: v.maxQty }}
            />
          ) : (
            <span className="pcard__out">Sold out</span>
          )}
        </div>
      </div>
    </article>
  );
}
