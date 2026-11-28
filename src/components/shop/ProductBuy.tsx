"use client";
import { useState } from "react";
import type { ProductCard as P } from "@/lib/catalog";
import Icon from "./Icon";
import { AddButton } from "./AddButton";
import { Price, pct } from "./ProductCard";
import { inr } from "@/lib/client";

/** Product page: gallery, size picker, add-to-cart (sticky on phones). */
export default function ProductBuy({ p }: { p: P }) {
  const firstAvail = p.variants.find((v) => v.available) ?? p.variants[0];
  const [vid, setVid] = useState(firstAvail.id);
  const [img, setImg] = useState(0);
  const v = p.variants.find((x) => x.id === vid) ?? firstAvail;
  const off = pct(v.price, v.mrp);
  const item = { productId: v.id, handle: p.handle, title: p.title, variant: v.label, merchantId: p.merchantId, merchantName: p.merchantName, price: v.price, mrp: v.mrp, image: p.images[0], maxQty: v.maxQty };

  return (
    <div className="pdp">
      <div className="pdp__gallery">
        <div className="pdp__main"><img src={p.images[img] ?? p.images[0]} alt={p.title} /></div>
        {p.images.length > 1 && (
          <div className="pdp__thumbs">
            {p.images.map((src, i) => (
              <button key={src} className={i === img ? "is-on" : ""} onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`}><img src={src} alt="" /></button>
            ))}
          </div>
        )}
      </div>
      <div className="pdp__info">
        <span className="pdp__seller"><Icon name="store" size={16} />{p.merchantName}</span>
        <h1>{p.title}</h1>
        <div className="pdp__price">
          <b>{inr(v.price)}</b>
          {off > 0 && <><s>{inr(v.mrp)}</s><em>Save {off}%</em></>}
        </div>
        <p className="pdp__tax">Inclusive of all taxes</p>

        {p.hasOptions && (
          <div>
            <p className="small" style={{ fontWeight: 650, marginBottom: 8 }}>Size</p>
            <div className="opts" role="radiogroup" aria-label="Size">
              {p.variants.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={x.id === vid} className={`opt ${x.id === vid ? "is-on" : ""}`} disabled={!x.available} onClick={() => setVid(x.id)}>
                  <b>{x.label}</b><span>{x.available ? inr(x.price) : "Sold out"}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pdp__buy">
          {v.available ? <AddButton item={item} large /> : <button className="btn btn--block" disabled>Sold out</button>}
        </div>

        <div className="pdp__points">
          <span><Icon name="cash" size={18} />Cash on delivery available</span>
          <span><Icon name="shield" size={18} />{p.group === "food" ? "Cooked fresh when you order" : "Quality checked and carefully packed"}</span>
          <span><Icon name="tag" size={18} />Shop prices, no hidden extras</span>
        </div>

        {p.description && <div className="pdp__desc">{p.description}</div>}
      </div>

      <div className="stickybuy">
        <Price price={v.price} mrp={v.mrp} />
        {v.available ? <AddButton item={item} large /> : <button className="btn" disabled>Sold out</button>}
      </div>
    </div>
  );
}
