import Link from "next/link";
import ProductCard from "@/components/shop/ProductCard";
import { SearchField } from "@/components/shop/ui";
import { getProducts, search, subCollections } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search | DailyDash" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 100);
  const results = search(q);
  const popular = getProducts().sort((a, b) => a.rank - b.rank).slice(0, 10);
  return (
    <div className="wrap" style={{ paddingTop: 18, paddingBottom: 32 }}>
      <div style={{ maxWidth: 640, marginBottom: 18 }}><SearchField autoFocus={!q} defaultValue={q} /></div>
      {q ? (
        <>
          <h1 style={{ fontSize: "1.375rem", marginBottom: 14 }}>
            {results.length ? `${results.length} ${results.length === 1 ? "result" : "results"} for “${q}”` : `No results for “${q}”`}
          </h1>
          {results.length ? (
            <div className="grid">{results.map((p) => <ProductCard key={p.handle} p={p} showSeller />)}</div>
          ) : (
            <p className="muted">Check the spelling, or try a shorter word like “rice”, “milk” or “shawarma”.</p>
          )}
        </>
      ) : (
        <>
          <h2 style={{ marginBottom: 12 }}>Browse categories</h2>
          <div className="chips" style={{ flexWrap: "wrap" }}>
            {[...subCollections("groceries"), ...subCollections("food")].map((c) => (
              <Link key={c.handle} className="chip" href={`/collections/${c.handle}`}>{c.title}</Link>
            ))}
          </div>
          <h2 style={{ margin: "20px 0 12px" }}>Popular right now</h2>
          <div className="grid">{popular.map((p) => <ProductCard key={p.handle} p={p} showSeller />)}</div>
        </>
      )}
    </div>
  );
}
