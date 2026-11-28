"use client";
import { useState } from "react";

/** Horizontal product rail with category chips (home page "Popular groceries"). */
export default function FilterRail({ chips, items }: { chips: { label: string; handle: string }[]; items: { collections: string[]; node: React.ReactNode }[] }) {
  const [on, setOn] = useState("");
  const shown = items.filter((i) => !on || i.collections.includes(on));
  return (
    <>
      <div className="chips" role="group" aria-label="Filter">
        {chips.map((c) => (
          <button key={c.handle} type="button" className={`chip ${on === c.handle ? "is-on" : ""}`} aria-pressed={on === c.handle} onClick={() => setOn(c.handle)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="rail">{shown.map((i) => i.node)}</div>
    </>
  );
}
