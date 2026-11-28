"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

/** Only allow same-site paths, never "//evil.com" or absolute URLs. */
export function safeReturn(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "";
}

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const returnTo = safeReturn(params.get("return_to"));
  const [mode, setMode] = useState<"login" | "signup">(params.get("mode") === "signup" ? "signup" : "login");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const digits = phone.replace(/\D/g, "").slice(-10);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setErr("");
    if (!/^[6-9]\d{9}$/.test(digits)) return setErr("Enter a valid 10-digit mobile number.");
    if (mode === "signup" && !name.trim()) return setErr("Enter your name.");
    if (mode === "signup" && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr("Enter a valid email address.");
    setBusy(true);
    try {
      const r = await api<{ devCode?: string }>("/api/auth/otp/request", { body: { phone: digits } });
      setDevCode(r.devCode);
      setStep("otp");
      try { localStorage.setItem("dd_phone", digits); } catch { /* ignore */ }
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!/^\d{6}$/.test(code)) return setErr("Enter the 6-digit code.");
    setBusy(true);
    try {
      const r = await api<{ user: { role: string } }>("/api/auth/otp/verify", {
        body: { phone: digits, code, name: mode === "signup" ? name.trim() : undefined, email: mode === "signup" ? email.trim() : undefined },
      });
      const role = r.user.role;
      const dest = role === "customer" ? returnTo || "/account" : role === "admin" ? "/admin" : role === "rider" ? "/rider" : "/merchant";
      router.replace(dest);
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ paddingTop: 12 }}>
      <div>
        <h1 style={{ fontSize: "1.625rem" }}>{mode === "signup" ? "Create your account" : "Log in"}</h1>
        <p className="muted small" style={{ marginTop: 4 }}>
          {returnTo === "/delivery-address" ? "Log in or sign up to choose your delivery address and check out." : "Save your addresses once and check out faster every time."}
        </p>
      </div>

      {step === "phone" && (
        <>
          <div className="tabs2" role="tablist">
            <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "is-on" : ""} onClick={() => { setMode("login"); setErr(""); }}>Log in</button>
            <button role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "is-on" : ""} onClick={() => { setMode("signup"); setErr(""); }}>Create account</button>
          </div>
          <form className="stack" onSubmit={sendCode} noValidate>
            {mode === "signup" && (
              <label className="field">Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required /></label>
            )}
            <label className="field">
              Mobile number
              <span className="prefix">
                <span>+91</span>
                <input type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, "").slice(0, 11))} placeholder="10-digit mobile number" required />
              </span>
              <small>We&apos;ll send a one-time code to this number.</small>
            </label>
            {mode === "signup" && (
              <label className="field">Email <small>(optional, for receipts)</small><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={120} /></label>
            )}
            {err && <p className="alert" role="alert">{err}</p>}
            <button className="btn btn--block" disabled={busy}>{busy ? "Sending…" : "Send code"}</button>
          </form>
        </>
      )}

      {step === "otp" && (
        <form className="stack" onSubmit={verify} noValidate>
          <p className="small">Enter the 6-digit code sent to <b>+91 {digits}</b>. <button type="button" className="link" style={{ background: "none", border: 0, padding: 0 }} onClick={() => { setStep("phone"); setCode(""); setErr(""); }}>Change</button></p>
          {devCode && <p className="alert alert--info small">Test mode (no SMS service connected yet): your code is <b>{devCode}</b></p>}
          <label className="field">
            One-time code
            <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} autoFocus style={{ letterSpacing: "0.3em", fontWeight: 700, fontSize: "1.25rem" }} />
          </label>
          {err && <p className="alert" role="alert">{err}</p>}
          <button className="btn btn--block" disabled={busy}>{busy ? "Checking…" : mode === "signup" ? "Create account" : "Log in"}</button>
          <button type="button" className="btn btn--ghost btn--block" disabled={busy} onClick={() => sendCode()}>Send a new code</button>
        </form>
      )}

      <p className="xs muted">By continuing you agree to our <Link className="link" href="/pages/terms">Terms</Link> and <Link className="link" href="/pages/privacy-policy">Privacy Policy</Link>.</p>
    </div>
  );
}
