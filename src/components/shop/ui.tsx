"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { cartCount, useCart } from "@/lib/client";

/** Opens/closes the categories drawer from anywhere (header button, tab bar). */
export const openMenu = () => window.dispatchEvent(new Event("dd:menu"));

export function SearchField({ autoFocus, defaultValue = "" }: { autoFocus?: boolean; defaultValue?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  return (
    <form
      role="search"
      className="search"
      onSubmit={(e) => { e.preventDefault(); router.push(`/search?q=${encodeURIComponent(q.trim())}`); }}
    >
      <Icon name="search" size={20} />
      <label className="sr-only" htmlFor={autoFocus ? "q-page" : undefined}>Search</label>
      <input id={autoFocus ? "q-page" : undefined} type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for groceries and food" autoFocus={autoFocus} enterKeyHint="search" autoComplete="off" />
    </form>
  );
}

export function CartBadge() {
  const cart = useCart();
  const n = cartCount(cart);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && n > 0 ? <span className="badge">{n > 99 ? "99+" : n}</span> : null;
}

export function MenuButton() {
  return (
    <button className="hdr__icon" onClick={openMenu} aria-label="Open categories menu">
      <Icon name="menu" />
    </button>
  );
}

type DrawerCol = { handle: string; title: string; image: string };
export function MenuDrawer({ groceries, food }: { groceries: DrawerCol[]; food: DrawerCol[] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => {
    const t = () => setOpen((o) => !o);
    window.addEventListener("dd:menu", t);
    return () => window.removeEventListener("dd:menu", t);
  }, []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open]);
  const go = () => setOpen(false);
  return (
    <>
      <div className={`drawer-scrim ${open ? "is-open" : ""}`} onClick={go} />
      <aside className={`drawer ${open ? "is-open" : ""}`} aria-label="Categories" aria-hidden={!open} inert={!open}>
        <div className="drawer__head">
          <span className="hdr__logo">daily<span>dash</span></span>
          <button className="hdr__icon" onClick={go} aria-label="Close menu"><Icon name="close" /></button>
        </div>
        <nav className="drawer__body">
          <Link className="drawer__link" href="/" onClick={go}>Home</Link>
          <div className="drawer__group">Groceries</div>
          <Link className="drawer__link drawer__link--all" href="/collections/day2day-supermarket" onClick={go}>View all</Link>
          {groceries.map((c) => (
            <Link key={c.handle} className="drawer__link" href={`/collections/${c.handle}`} onClick={go}>
              <img src={c.image} alt="" loading="lazy" />{c.title}
            </Link>
          ))}
          <div className="drawer__group">Food</div>
          <Link className="drawer__link drawer__link--all" href="/collections/maakkus-grillex" onClick={go}>View all</Link>
          {food.map((c) => (
            <Link key={c.handle} className="drawer__link" href={`/collections/${c.handle}`} onClick={go}>
              <img src={c.image} alt="" loading="lazy" />{c.title}
            </Link>
          ))}
          <div className="drawer__sep" />
          {[
            ["About us", "/pages/about"], ["Contact us", "/pages/contact"], ["FAQs", "/pages/faqs"],
            ["Delivery information", "/pages/delivery"], ["Refund & cancellation", "/pages/refund-policy"],
            ["Privacy policy", "/pages/privacy-policy"], ["Terms & conditions", "/pages/terms"],
          ].map(([t, h]) => <Link key={h} className="drawer__link" href={h} onClick={go}>{t}</Link>)}
          <div className="drawer__sep" />
          <Link className="drawer__link" href="/account" onClick={go}>Your account</Link>
        </nav>
      </aside>
    </>
  );
}

export function TabBar() {
  const path = usePathname();
  const is = (p: string) => (p === "/" ? path === "/" : path.startsWith(p));
  return (
    <nav className="tabbar" aria-label="App">
      <Link href="/" className={is("/") ? "is-on" : ""}><Icon name="home" />Home</Link>
      <button onClick={openMenu} className={is("/collections") ? "is-on" : ""}><Icon name="grid" />Categories</button>
      <Link href="/search" className={is("/search") ? "is-on" : ""}><Icon name="search" />Search</Link>
      <Link href="/cart" className={is("/cart") ? "is-on" : ""}><Icon name="bag" />Cart<CartBadge /></Link>
      <Link href="/account" className={is("/account") || is("/orders") ? "is-on" : ""}><Icon name="user" />Account</Link>
    </nav>
  );
}
