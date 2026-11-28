"use client";
import { useState } from "react";
import { api } from "@/lib/client";

export default function ContactForm() {
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setErr("");
    setBusy(true);
    try { await api("/api/contact", { body: f }); setDone(true); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="card card--soft">
        <h2 style={{ marginTop: 0 }}>Thanks for your message</h2>
        <p>We will get back to you as soon as we can.</p>
        <button className="btn btn--ghost btn--sm" style={{ marginTop: 10 }} onClick={() => setDone(false)}>Send another message</button>
      </div>
    );
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <div><h2 style={{ marginTop: 0 }}>Send us a message</h2><p className="small muted">Fill in the form and we will reply by email.</p></div>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" placeholder="Leave this field empty" />
      <div className="fgrid">
        <label className="field">Name<input name="name" maxLength={60} autoComplete="name" /></label>
        <label className="field">Email *<input name="email" type="email" required maxLength={120} autoComplete="email" /></label>
        <label className="field full">Phone number <small>(optional)</small><input name="phone" type="tel" maxLength={15} autoComplete="tel" /></label>
        <label className="field full">Message *<textarea name="message" required maxLength={2000} rows={5} /></label>
      </div>
      {err && <p className="alert" role="alert">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
      <p className="xs muted">Fields marked with * are required. We only use your details to answer your message.</p>
    </form>
  );
}
