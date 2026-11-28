"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, useApi } from "@/lib/client";

type Me = { user: { name: string; role: string } | null };

/** Header for the merchant, rider and admin portals. */
export default function OpsHeader() {
  const { data, reload } = useApi<Me>("/api/auth/me");
  const router = useRouter();
  const role = data?.user?.role;

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    await reload();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="header">
      <div className="container row">
        <Link href="/" className="logo">Daily<span>Dash</span></Link>
        <nav className="nav" aria-label="Main">
          {role?.startsWith("merchant") && <Link href="/merchant">Merchant</Link>}
          {role === "rider" && <Link href="/rider">Deliveries</Link>}
          {role === "admin" && <Link href="/admin">Admin</Link>}
          {data?.user ? <button onClick={logout}>Sign out</button> : <Link href="/login">Sign in</Link>}
        </nav>
      </div>
    </header>
  );
}
