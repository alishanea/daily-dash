"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";

const HOME: Record<string, string> = { customer: "/", merchant_operator: "/merchant", merchant_manager: "/merchant", rider: "/rider", admin: "/admin" };

function LoginForm() {
  const next = useSearchParams().get("next");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const r = await api<{ devCode?: string }>("/api/auth/otp/request", { body: { phone } });
      setDevCode(r.devCode);
      setStep("code");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const r = await api<{ user: { role: string } }>("/api/auth/otp/verify", { body: { phone, code, name } });
      window.location.href = next && next.startsWith("/") ? next : HOME[r.user.role] ?? "/";
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div style={{ maxWidth: 420, margin: "24px auto" }} className="stack">
      <div className="card stack">
        <h1>Sign in</h1>
        {step === "phone" ? (
          <form onSubmit={request} className="stack">
            <label>Mobile number<input inputMode="numeric" autoComplete="tel" placeholder="10-digit mobile" value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>
            <label>Your name (new customers)<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <button className="btn btn-primary" disabled={busy}>Send OTP</button>
          </form>
        ) : (
          <form onSubmit={verify} className="stack">
            <p className="muted">Enter the 6-digit code sent to {phone}.</p>
            {devCode && <p className="alert alert-warn small">Development mode (no SMS provider configured). Your code is <b>{devCode}</b></p>}
            <label>OTP<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required autoFocus /></label>
            <button className="btn btn-primary" disabled={busy}>Verify & continue</button>
            <button type="button" className="btn" onClick={() => { setStep("phone"); setCode(""); }}>Change number</button>
          </form>
        )}
        {err && <p className="alert alert-bad" role="alert">{err}</p>}
      </div>
      {process.env.NODE_ENV !== "production" && (
        <div className="card small muted">
          <b>Demo accounts</b> (from seed data)
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            <li>Admin / dispatcher: 9000000001</li>
            <li>Supermarket manager: 9000000002</li>
            <li>Restaurant manager: 9000000003</li>
            <li>Riders: 9000000004, 9000000005</li>
            <li>Customer: 9000000006 (or any new number)</li>
          </ul>
        </div>
      )}
    </div>
  );
}

export default function Login() {
  return <Suspense><LoginForm /></Suspense>;
}
