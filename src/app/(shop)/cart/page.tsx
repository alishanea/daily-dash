import ProductCard from "@/components/shop/ProductCard";
import CartView from "@/components/shop/CartView";
import { getProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your cart | DailyDash" };

export default function CartPage() {
  const all = getProducts().sort((a, b) => a.rank - b.rank);
  const picks = [...all.filter((p) => p.group === "groceries").slice(0, 5), ...all.filter((p) => p.group === "food").slice(0, 5)];
  return (
    <div className="wrap">
      <CartView />
      <section className="section">
        <div className="shead"><h2>You might like</h2></div>
        <div className="rail">{picks.map((p) => <ProductCard key={p.handle} p={p} />)}</div>
      </section>
    </div>
  );
}
