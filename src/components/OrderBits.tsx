import { STATUS_LABEL, statusTone, fmtTime, inr } from "@/lib/client";

export function StatusPill({ s }: { s: string }) {
  return <span className={`pill ${statusTone(s)}`}>{STATUS_LABEL[s] ?? s}</span>;
}

export type Ev = { id: string; fromStatus: string | null; toStatus: string; source: string; timestamp: string; note?: string };

export function Timeline({ events }: { events: Ev[] }) {
  return (
    <ol className="timeline">
      {events.map((e) => (
        <li key={e.id}>
          <b>{STATUS_LABEL[e.toStatus] ?? e.toStatus}</b> <span className="muted small">· {fmtTime(e.timestamp)} · {e.source}</span>
          {e.note && <div className="small muted">{e.note}</div>}
        </li>
      ))}
    </ol>
  );
}

export type Item = { id: string; nameSnapshot: string; unit: string; quantity: number; unitPrice: number; lineTotal: number };

export function Items({ items }: { items: Item[] }) {
  return (
    <table className="data">
      <tbody>
        {items.map((i) => (
          <tr key={i.id}>
            <td><b>{i.quantity} ×</b> {i.nameSnapshot} <span className="muted small">({i.unit})</span></td>
            <td className="right">{inr(i.lineTotal)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const mapsLink = (c: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
