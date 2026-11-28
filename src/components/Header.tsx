"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, useApi, useCart } from "@/lib/client";

type Me = { user: { name: string; role: string } | null };

export default function Header() {
  const { data, reload } = useApi<Me>("/api/auth/me");
  const cart = useCart();
  const router = useRouter();
  const role = data?.user?.role;
  const count = cart.lines.reduce((s, l) => s + l.quantity, 0);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    await reload();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="header">
      <div className="container row">
        <Link href="/" className="logo">Daily<span>Dash</span></Link>
        <nav className="nav" aria-label="Main">
          {(!role || role === "customer") && (
            <>
              <Link href="/cart">Cart{count > 0 && <span className="badge-count">{count}</span>}</Link>
              {role === "customer" && <Link href="/orders">Orders</Link>}
            </>
          )}
          {role?.startsWith("merchant") && <Link href="/merchant">Merchant</Link>}
          {role === "rider" && <Link href="/rider">Deliveries</Link>}
          {role === "admin" && <Link href="/admin">Admin</Link>}
          {data?.user ? (
            <>
              {role === "customer" && <Link href="/profile">Profile</Link>}
              <button onClick={logout}>Sign out</button>
            </>
          ) : (
            <Link href="/login">Sign in</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
