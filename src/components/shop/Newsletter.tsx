"use client";
import { useState } from "react";
import { api } from "@/lib/client";

export default function Newsletter() {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErr("");
    setState("busy");
    try {
      await api("/api/newsletter", { body: { email: f.get("email"), website: f.get("website") } });
      setState("done");
    } catch (x) {
      setErr((x as Error).message);
      setState("idle");
    }
  }
  if (state === "done") return <p className="alert alert--ok" style={{ marginTop: 12 }}><b>You are on the list.</b> Thanks for signing up.</p>;
  return (
    <>
      <form onSubmit={submit} noValidate>
        <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" placeholder="Leave this field empty" />
        <label className="sr-only" htmlFor="nl-email">Email address</label>
        <input id="nl-email" name="email" type="email" required placeholder="Email address" autoComplete="email" />
        <button className="btn" disabled={state === "busy"}>Sign up</button>
      </form>
      {err ? <p className="alert" style={{ marginTop: 8 }}>{err}</p> : <p className="xs muted" style={{ marginTop: 8 }}>You can unsubscribe at any time.</p>}
    </>
  );
}
