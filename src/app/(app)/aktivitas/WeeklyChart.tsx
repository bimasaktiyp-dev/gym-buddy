"use client";

import { useState } from "react";

type Week = { start: string; byKind: Record<string, number>; sessions: number };

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const label = (day: string) => `${Number(day.slice(8, 10))} ${BULAN[Number(day.slice(5, 7)) - 1]}`;

/** Batang bertumpuk: jumlah sesi per minggu, warna per sport. Ketuk batang untuk detail. */
export default function WeeklyChart({ weeks, kinds, names, colors }: {
  weeks: Week[];
  kinds: string[];
  names: Record<string, string>;
  colors: Record<string, string>;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...weeks.map((w) => w.sessions));
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max];
  const sel = active == null ? null : weeks[active];

  return (
    <div>
      {kinds.length > 1 && (
        <ul className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {kinds.map((k) => (
            <li key={k} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: colors[k] }} />
              {names[k] ?? k}
            </li>
          ))}
        </ul>
      )}
      <div className="relative flex h-40 gap-2">
        {/* sumbu Y */}
        <div className="relative w-4 shrink-0 text-right text-[10px] tabular-nums text-[var(--chart-text)]">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
              {t}
            </span>
          ))}
        </div>
        <div className="relative flex flex-1 items-end gap-1.5">
          {ticks.map((t) => (
            <div key={t} className="pointer-events-none absolute inset-x-0 border-t border-[var(--chart-grid)]" style={{ bottom: `${(t / max) * 100}%` }} />
          ))}
          {weeks.map((w, i) => (
            <button
              key={w.start}
              type="button"
              onClick={() => setActive(active === i ? null : i)}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              aria-label={`Minggu ${label(w.start)}: ${w.sessions} sesi`}
              className={`relative flex h-full flex-1 flex-col-reverse items-stretch rounded-md transition ${active === i ? "bg-slate-100 dark:bg-white/5" : ""}`}
            >
              <span className="bar-grow flex flex-col-reverse gap-[2px]" style={{ height: `${(w.sessions / max) * 100}%` }}>
                {kinds
                  .filter((k) => w.byKind[k])
                  .map((k, j, arr) => (
                    <span
                      key={k}
                      className={j === arr.length - 1 ? "rounded-t-[4px]" : ""}
                      style={{ flex: w.byKind[k], background: colors[k] }}
                    />
                  ))}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="ml-6 mt-1 flex gap-1.5 text-[10px] text-[var(--chart-text)]">
        {weeks.map((w, i) => (
          <span key={w.start} className="flex-1 text-center tabular-nums">
            {i % 2 === weeks.length % 2 || weeks.length <= 6 ? label(w.start) : ""}
          </span>
        ))}
      </div>
      <p className="mt-2 min-h-5 text-xs">
        {sel ? (
          <>
            <b>Minggu {label(sel.start)}</b>: {sel.sessions} sesi
            {sel.sessions > 0 &&
              ` — ${kinds
                .filter((k) => sel.byKind[k])
                .map((k) => `${names[k] ?? k} ${sel.byKind[k]}`)
                .join(", ")}`}
          </>
        ) : (
          <span className="muted">Ketuk batang untuk lihat rincian minggunya.</span>
        )}
      </p>
    </div>
  );
}
