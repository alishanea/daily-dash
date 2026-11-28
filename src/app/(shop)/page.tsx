import Link from "next/link";
import Icon from "@/components/shop/Icon";
import ProductCard from "@/components/shop/ProductCard";
import { SearchField } from "@/components/shop/ui";
import FilterRail from "@/components/shop/FilterRail";
import { getCollections, getProducts, subCollections, type Collection } from "@/lib/catalog";

function CatGrid({ items }: { items: Collection[] }) {
  return (
    <ul className="cats">
      {items.map((c) => (
        <li key={c.handle}>
          <Link className="cat" href={`/collections/${c.handle}`}>
            <span className="cat__img"><img src={c.image} alt="" loading="lazy" /></span>
            <span className="cat__name">{c.title}</span>
            <span className="cat__count">{c.count} {c.count === 1 ? "item" : "items"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const products = getProducts();
  const cols = getCollections();
  const img = (h: string) => cols.find((c) => c.handle === h)?.image ?? "";
  const groceries = products.filter((p) => p.group === "groceries").sort((a, b) => a.rank - b.rank);
  const food = products.filter((p) => p.group === "food").sort((a, b) => a.rank - b.rank);

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="hero__box">
            <div className="hero__copy">
              <span className="hero__pill"><i />Groceries &amp; hot meals, one app</span>
              <h1>Groceries &amp; meals,<em>delivered to your door.</em></h1>
              <p className="hero__sub">Fresh groceries and freshly cooked meals from trusted local partners. Shop prices, simple ordering, cash on delivery.</p>
              <div className="hero__search"><SearchField /></div>
              <div className="hero__ticks">
                <span><Icon name="check" size={18} />Cash on delivery</span>
                <span><Icon name="check" size={18} />Quality checked</span>
                <span><Icon name="check" size={18} />Shop prices</span>
              </div>
            </div>
            <div className="hero__tiles">
              <Link className="tile" href="/collections/day2day-supermarket">
                <img src={img("fruits-vegetables")} alt="" />
                <span className="tile__count">{groceries.length} PRODUCTS</span>
                <span className="tile__title">Groceries</span>
                <span className="tile__cta">Shop now →</span>
              </Link>
              <Link className="tile" href="/collections/maakkus-grillex">
                <img src={img("alfahams-shawaya")} alt="" />
                <span className="tile__count">{food.length} DISHES</span>
                <span className="tile__title">Food</span>
                <span className="tile__cta">Order now →</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="shead"><h2>Groceries</h2><Link href="/collections/day2day-supermarket">See all {groceries.length}</Link></div>
          <CatGrid items={subCollections("groceries")} />
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="shead"><h2>Food</h2><Link href="/collections/maakkus-grillex">See full menu</Link></div>
          <CatGrid items={subCollections("food")} />
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap promos">
          <Link className="promo" href="/collections/day2day-supermarket">
            <img src={img("day2day-supermarket")} alt="" loading="lazy" />
            <strong>Everyday groceries</strong><span>Staples, fresh produce, dairy and home care.</span><em>Shop now →</em>
          </Link>
          <Link className="promo" href="/collections/maakkus-grillex">
            <img src={img("maakkus-grillex")} alt="" loading="lazy" />
            <strong>Hot meals</strong><span>Alfaham, mandhi, shawarma and burgers, cooked when you order.</span><em>Order now →</em>
          </Link>
          <Link className="promo" href="/collections/dairy-eggs">
            <img src={img("dairy-eggs")} alt="" loading="lazy" />
            <strong>Breakfast basics</strong><span>Milk, eggs, curd and bread for the morning.</span><em>Shop now →</em>
          </Link>
        </div>
      </section>

      <section className="section section--tint">
        <div className="wrap">
          <div className="shead"><h2>Popular groceries</h2><Link href="/collections/day2day-supermarket">See all</Link></div>
          <FilterRail
            chips={[
              { label: "All", handle: "" },
              { label: "Vegetables & fruits", handle: "fruits-vegetables" },
              { label: "Dairy & eggs", handle: "dairy-eggs" },
              { label: "Rice & staples", handle: "rice-staples" },
              { label: "Home care", handle: "home-personal-care" },
            ]}
            items={groceries.map((p) => ({ collections: p.collections, node: <ProductCard key={p.handle} p={p} /> }))}
          />
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="shead"><h2>Hungry? Order a meal</h2><Link href="/collections/maakkus-grillex">See full menu</Link></div>
          <div className="rail">{food.slice(0, 14).map((p) => <ProductCard key={p.handle} p={p} />)}</div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap trust">
          {[
            ["shield", "Quality products", "Carefully packed and checked"],
            ["tag", "Fair prices", "Clear prices, no hidden extras"],
            ["cash", "Cash on delivery", "Pay when your order arrives"],
            ["help", "Here to help", "Contact support"],
          ].map(([i, t, s]) => (
            <div className="trust__item" key={t}>
              <span className="trust__icon"><Icon name={i} /></span>
              <div>{t === "Here to help" ? <Link href="/pages/contact"><strong>{t}</strong><span>{s}</span></Link> : <><strong>{t}</strong><span>{s}</span></>}</div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
