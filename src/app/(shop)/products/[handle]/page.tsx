import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import ProductCard from "@/components/shop/ProductCard";
import ProductBuy from "@/components/shop/ProductBuy";
import { getCollections, getProduct, getProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getProduct((await params).handle);
  return p ? { title: `${p.title} | DailyDash`, description: p.description.slice(0, 160) || `${p.title} from ${p.merchantName}` } : { title: "Not found | DailyDash" };
}

export default async function ProductPage({ params }: Props) {
  const { handle } = await params;
  const p = getProduct(handle);
  if (!p) notFound();
  const col = getCollections().find((c) => c.handle === p.collections[0]);
  const parent = p.group === "groceries" ? { h: "day2day-supermarket", t: "Groceries" } : { h: "maakkus-grillex", t: "Food" };
  const related = getProducts().filter((x) => x.handle !== p.handle && x.collections.some((c) => p.collections.includes(c))).slice(0, 10);
  const more = related.length < 6 ? getProducts().filter((x) => x.group === p.group && x.handle !== p.handle && !related.includes(x)).slice(0, 10 - related.length) : [];

  return (
    <div className="wrap has-sticky">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href={`/collections/${parent.h}`}>{parent.t}</Link>
        {col && <> / <Link href={`/collections/${col.handle}`}>{col.title}</Link></>} / {p.title}
      </nav>
      <ProductBuy p={p} />
      <section className="section" style={{ paddingTop: 8 }}>
        <div className="shead"><h2>You might like</h2>{col && <Link href={`/collections/${col.handle}`}>See all</Link>}</div>
        <div className="rail">{[...related, ...more].map((x) => <ProductCard key={x.handle} p={x} />)}</div>
      </section>
    </div>
  );
}
