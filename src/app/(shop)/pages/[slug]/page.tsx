import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PAGES } from "@/data/content";
import ContactForm from "@/components/shop/ContactForm";
import { read } from "@/lib/db";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return Object.keys(PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = PAGES[(await params).slug];
  return { title: p ? `${p.title} | DailyDash` : "Not found | DailyDash" };
}

export default async function ContentPage({ params }: Props) {
  const page = PAGES[(await params).slug];
  if (!page) notFound();
  const support = read().supportContact;
  return (
    <div className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / {page.title}</nav>
      <article className="prose">
        <h1>{page.title}</h1>
        {page.blocks.map((b, i) => {
          if ("h" in b) return <h2 key={i}>{b.h}</h2>;
          if ("note" in b) return <p key={i} className="alert alert--info small">{b.note}</p>;
          if ("ol" in b) return <ol key={i}>{b.ol.map((t) => <li key={t}>{t}</li>)}</ol>;
          if ("p" in b) return <p key={i}>{b.p}{b.link && <> <Link className="link" href={b.link.href}>{b.link.text}</Link>.</>}</p>;
          if ("partner" in b) {
            const x = b.partner;
            return (
              <div key={i} className="card" style={{ margin: "14px 0" }}>
                <p className="xs" style={{ fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--dd-primary)" }}>{x.kicker}</p>
                <h2 style={{ margin: "4px 0 6px" }}>{x.name}</h2>
                <p className="muted">{x.text}</p>
                <Link className="btn btn--sm" href={x.href} style={{ marginTop: 6 }}>{x.cta} →</Link>
              </div>
            );
          }
          if ("faq" in b) {
            return (
              <div key={i} className="stack">
                {b.faq.map((f) => (
                  <details key={f.q} className="card" style={{ padding: "14px 16px" }}>
                    <summary style={{ fontWeight: 650, cursor: "pointer", color: "var(--dd-ink)" }}>{f.q}</summary>
                    <p style={{ marginTop: 8 }}>{f.a}{f.link && <> <Link className="link" href={f.link.href}>{f.link.text}</Link>.</>}</p>
                  </details>
                ))}
              </div>
            );
          }
          if ("contactForm" in b) {
            return (
              <div key={i} className="stack" style={{ marginTop: 12 }}>
                <div className="row" style={{ flexWrap: "wrap" }}>
                  <a className="btn btn--ghost btn--sm" href={`tel:${support.phone.replace(/\s/g, "")}`}>Call {support.phone}</a>
                  <a className="btn btn--ghost btn--sm" href={`https://wa.me/${support.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp us</a>
                </div>
                <ContactForm />
              </div>
            );
          }
          return null;
        })}
      </article>
    </div>
  );
}
