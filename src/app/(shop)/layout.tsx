import "./shop.css";
import Link from "next/link";
import Icon from "@/components/shop/Icon";
import { CartBadge, MenuButton, MenuDrawer, SearchField, TabBar } from "@/components/shop/ui";
import Newsletter from "@/components/shop/Newsletter";
import { getProducts, subCollections } from "@/lib/catalog";

export const dynamic = "force-dynamic";

function Announcement() {
  const onSale = getProducts().filter((p) => p.merchantId === "m1" && p.mrp > p.price);
  if (!onSale.length) return null;
  const best = Math.max(...onSale.map((p) => Math.round(((p.mrp - p.price) / p.mrp) * 100)));
  return (
    <div className="announce">
      <Link className="wrap" href="/collections/day2day-supermarket">
        <span className="announce__pill">SALE</span>
        <span className="announce__text">Save up to {best}% on {onSale.length} everyday essentials</span>
      </Link>
    </div>
  );
}

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  const pick = (c: { handle: string; title: string; image: string }) => ({ handle: c.handle, title: c.title, image: c.image });
  return (
    <div className="shop">
      <Announcement />
      <header className="hdr">
        <div className="wrap">
          <div className="hdr__bar">
            <MenuButton />
            <Link href="/" className="hdr__logo" aria-label="DailyDash home">daily<span>dash</span></Link>
            <div className="hdr__mid">
              <nav className="hdr__nav" aria-label="Shop">
                <Link href="/collections/day2day-supermarket">Groceries</Link>
                <Link href="/collections/maakkus-grillex">Food</Link>
                <Link href="/pages/about">About</Link>
              </nav>
              <div className="hdr__search"><SearchField /></div>
            </div>
            <div className="hdr__actions">
              <Link className="hdr__icon" href="/account" aria-label="Your account"><Icon name="user" /></Link>
              <Link className="hdr__icon hdr__cart" href="/cart" aria-label="Cart"><Icon name="bag" /><CartBadge /></Link>
            </div>
          </div>
          <div className="hdr__mobile-search"><SearchField /></div>
        </div>
      </header>
      <MenuDrawer groceries={subCollections("groceries").map(pick)} food={subCollections("food").map(pick)} />

      <main id="main">{children}</main>

      <footer className="foot">
        <div className="wrap">
          <div className="foot__grid">
            <div className="foot__news">
              <h3>Get the latest news</h3>
              <p className="muted small">New products and offers, straight to your inbox.</p>
              <Newsletter />
            </div>
            <div>
              <h3>Help</h3>
              <ul className="foot__links">
                <li><Link href="/">Home</Link></li>
                <li><Link href="/pages/delivery">Delivery Information</Link></li>
                <li><Link href="/pages/about">About Us</Link></li>
                <li><Link href="/pages/contact">Contact Us</Link></li>
                <li><Link href="/pages/faqs">FAQs</Link></li>
                <li><Link href="/pages/privacy-policy">Privacy Policy</Link></li>
                <li><Link href="/pages/terms">Terms &amp; Conditions</Link></li>
                <li><Link href="/pages/refund-policy">Refund Policy</Link></li>
              </ul>
            </div>
          </div>
          <div className="foot__bottom">
            <span>© {new Date().getFullYear()} dailydash · Pay by cash on delivery</span>
            <nav aria-label="Policies">
              <Link href="/pages/privacy-policy">Privacy Policy</Link>
              <Link href="/pages/refund-policy">Refund and Cancellation Policy</Link>
              <Link href="/pages/delivery">Delivery information</Link>
              <Link href="/pages/terms">Terms and Conditions</Link>
            </nav>
          </div>
        </div>
      </footer>
      <TabBar />
    </div>
  );
}
