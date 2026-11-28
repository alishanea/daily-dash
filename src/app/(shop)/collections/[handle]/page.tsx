import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import ProductCard from "@/components/shop/ProductCard";
import SortSelect from "@/components/shop/SortSelect";
import { getCollection, subCollections, type ProductCard as P } from "@/lib/catalog";

export const dynamic = "force-dynamic";

const SORTS: Record<string, (a: P, b: P) => number> = {
  featured: (a, b) => a.rank - b.rank,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  "title-asc": (a, b) => a.title.localeCompare(b.title),
  discount: (a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp,
};

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<{ sort?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = getCollection((await params).handle);
  return { title: c ? `${c.collection.title} | DailyDash` : "Not found | DailyDash" };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { handle } = await params;
  const { sort = "featured" } = await searchParams;
  const data = getCollection(handle);
  if (!data) notFound();
  const { collection: c, products } = data;
  const list = [...products].sort(SORTS[sort] ?? SORTS.featured);
  const siblings = c.group ? subCollections(c.group) : [];
  const parent = c.group === "groceries" ? { h: "day2day-supermarket", t: "Groceries" } : c.group === "food" ? { h: "maakkus-grillex", t: "Food" } : null;

  return (
    <div className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        {parent && !c.parent && <> / <Link href={`/collections/${parent.h}`}>{parent.t}</Link></>}
        {" / "}{c.title}
      </nav>
      <div className="chead">
        <div>
          <h1>{c.parent && parent ? parent.t : c.title}</h1>
          <p>{list.length} {list.length === 1 ? "item" : "items"}{c.parent && c.merchantId ? ` from ${c.title}` : ""}</p>
        </div>
        <SortSelect value={sort} />
      </div>
      {siblings.length > 0 && (
        <div className="chips" aria-label="Categories">
          {parent && <Link className={`chip ${c.parent ? "is-on" : ""}`} href={`/collections/${parent.h}`}>All</Link>}
          {siblings.map((s) => (
            <Link key={s.handle} className={`chip ${s.handle === c.handle ? "is-on" : ""}`} href={`/collections/${s.handle}`}>{s.title}</Link>
          ))}
        </div>
      )}
      {list.length ? (
        <div className="grid" style={{ paddingBottom: 32 }}>
          {list.map((p) => <ProductCard key={p.handle} p={p} showSeller={handle === "all"} />)}
        </div>
      ) : (
        <div className="empty"><h2>Nothing here yet</h2><p>New products are added often. Check back soon.</p><Link className="btn" href="/">Back to home</Link></div>
      )}
    </div>
  );
}
