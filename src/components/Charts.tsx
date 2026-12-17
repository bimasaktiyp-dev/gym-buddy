"use client";

import { useId, useMemo, useRef, useState } from "react";

/* Grafik SVG ringan tanpa library. Semua interaktif: sentuh/arahkan untuk lihat angka. */

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const tgl = (d: string) => {
  const x = new Date(`${d}T00:00:00Z`);
  return `${x.getUTCDate()} ${BULAN[x.getUTCMonth()]}`;
};
const hari = (d: string) => HARI[new Date(`${d}T00:00:00Z`).getUTCDay()];
const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
const nf = (n: number, digits = 1) => n.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });

function niceTicks(min: number, max: number, count = 4) {
  const span = max - min || 1;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

/** pct = posisi horizontal (0–100% lebar grafik); dijaga tidak keluar tepi. */
function Tooltip({ pct, children }: { pct: number; children: React.ReactNode }) {
  const left = `clamp(72px, ${pct.toFixed(2)}%, calc(100% - 72px))`;
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-navy-850/95"
      style={{ left }}
    >
      {children}
    </div>
  );
}

function Swatch({ color, dashed }: { color: string; dashed?: boolean }) {
  return dashed ? (
    <span className="inline-block h-0 w-3 border-t-2 border-dashed" style={{ borderColor: color }} />
  ) : (
    <span className="inline-block size-2.5 rounded-full" style={{ background: color }} />
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <Swatch color={i.color} dashed={i.dashed} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/* ---------------- Tren berat ---------------- */

export type TrendPoint = { day: string; weight: number; avg7: number };

const RANGES = [
  { key: 14, label: "14H" },
  { key: 30, label: "30H" },
  { key: 90, label: "90H" },
  { key: 0, label: "Semua" },
];

export function WeightTrend({ series, today, target, color = "var(--series-1)" }: { series: TrendPoint[]; today: string; target?: number | null; color?: string }) {
  const [range, setRange] = useState(30);
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const gid = useId().replace(/:/g, "");

  const pts = useMemo(() => {
    if (!range) return series;
    const from = dayNum(today) - range + 1;
    return series.filter((p) => dayNum(p.day) >= from);
  }, [series, range, today]);

  const W = 340;
  const H = 170;
  const P = { l: 36, r: 10, t: 12, b: 22 };

  const tabs = (
    <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-white/5" role="tablist">
      {RANGES.map((r) => (
        <button
          key={r.key}
          role="tab"
          aria-selected={range === r.key}
          onClick={() => setRange(r.key)}
          className={`min-h-8 rounded-[10px] px-3 py-1.5 text-xs font-semibold transition ${range === r.key ? "bg-white text-slate-900 shadow-sm dark:bg-navy-700 dark:text-white" : "text-slate-500"}`}
        >
          {r.label}
        </button>
      ))}
    </div>
  );

  if (pts.length < 2) {
    return (
      <div>
        <div className="mb-2 flex justify-end">{tabs}</div>
        <p className="muted py-10 text-center text-sm">Grafik muncul setelah ada minimal 2 hari timbangan di rentang ini.</p>
      </div>
    );
  }

  const x0 = range ? dayNum(today) - range + 1 : dayNum(pts[0].day);
  const x1 = dayNum(today);
  const vals = pts.flatMap((p) => [p.weight, p.avg7]);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (target != null && target >= lo - 4) lo = Math.min(lo, target);
  const pad = Math.max(0.4, (hi - lo) * 0.12);
  lo -= pad;
  hi += pad;
  const x = (d: string) => P.l + ((dayNum(d) - x0) / Math.max(1, x1 - x0)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.avg7).toFixed(1)}`).join(" ");
  const area = `${line} L${x(pts[pts.length - 1].day).toFixed(1)},${H - P.b} L${x(pts[0].day).toFixed(1)},${H - P.b} Z`;
  const ticks = niceTicks(lo, hi, 3).filter((t) => t > lo && t < hi);

  function onMove(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(x(p.day) - sx) < Math.abs(x(pts[best].day) - sx)) best = i;
    });
    setHover(best);
  }
  const hp = hover != null ? pts[hover] : null;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <Legend
          items={[
            { label: "Rata-rata 7 hari", color },
            ...(target != null ? [{ label: "Target", color: "#f2a600", dashed: true }] : []),
          ]}
        />
        {tabs}
      </div>
      <div ref={ref} className="relative touch-pan-y select-none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label="Grafik tren berat">
          <defs>
            <linearGradient id={`g${gid}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
              <text x={P.l - 6} y={y(t) + 3} textAnchor="end" fontSize={9} fill="var(--chart-text)">{nf(t, t % 1 ? 1 : 0)}</text>
            </g>
          ))}
          {target != null && target > lo && target < hi && (
            <line x1={P.l} x2={W - P.r} y1={y(target)} y2={y(target)} stroke="#f2a600" strokeDasharray="5 4" strokeWidth={1.5} />
          )}
          <path key={`a${range}`} d={area} fill={`url(#g${gid})`} className="page-enter" />
          {pts.map((p) => (
            <circle key={p.day} cx={x(p.day)} cy={y(p.weight)} r={2} fill="var(--chart-text)" opacity={0.45} />
          ))}
          <path key={range} d={line} pathLength={1} className="draw" fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {hp && (
            <g>
              <line x1={x(hp.day)} x2={x(hp.day)} y1={P.t} y2={H - P.b} stroke="var(--chart-text)" strokeWidth={1} strokeDasharray="2 3" />
              <circle cx={x(hp.day)} cy={y(hp.avg7)} r={5} fill={color} stroke="white" strokeWidth={2} />
            </g>
          )}
          <text x={P.l} y={H - 5} fontSize={9} fill="var(--chart-text)">{tgl(pts[0].day)}</text>
          <text x={W - P.r} y={H - 5} textAnchor="end" fontSize={9} fill="var(--chart-text)">{tgl(pts[pts.length - 1].day)}</text>
        </svg>
        {hp && (
          <Tooltip pct={(x(hp.day) / W) * 100}>
            <div className="font-semibold">{hari(hp.day)}, {tgl(hp.day)}</div>
            <div className="tabular-nums">Timbangan: <b>{nf(hp.weight)} kg</b></div>
            <div className="tabular-nums">Rata-rata 7 hari: <b>{nf(hp.avg7)} kg</b></div>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/* ---------------- Kalori masuk vs terbakar ---------------- */

export type EnergyDay = { day: string; kcal: number | null; burned: number | null };

export function EnergyBars({ days, target }: { days: EnergyDay[]; target: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const W = 340;
  const H = 160;
  const P = { l: 34, r: 6, t: 10, b: 22 };
  const max = Math.max(target, ...days.map((d) => Math.max(d.kcal ?? 0, d.burned ?? 0))) * 1.1;
  const ticks = niceTicks(0, max, 3).filter((t) => t > 0 && t < max);
  const slot = (W - P.l - P.r) / days.length;
  const bw = Math.min(14, (slot - 10) / 2);
  const y = (v: number) => P.t + (1 - v / max) * (H - P.t - P.b);
  const base = H - P.b;
  const bar = (cx: number, v: number, color: string, i = 0) => {
    const top = y(v);
    const h = Math.max(0, base - top);
    if (h <= 0) return null;
    const r = Math.min(4, h / 2, bw / 2);
    return <path d={`M${cx},${base} V${top + r} Q${cx},${top} ${cx + r},${top} H${cx + bw - r} Q${cx + bw},${top} ${cx + bw},${top + r} V${base} Z`} fill={color} className="bar-grow" style={{ "--d": `${i * 60}ms` } as React.CSSProperties} />;
  };
  const hd = hover != null ? days[hover] : null;

  return (
    <div>
      <div className="mb-2">
        <Legend
          items={[
            { label: "Kalori masuk", color: "var(--series-1)" },
            { label: "Kalori aktif (jam)", color: "var(--series-3)" },
            { label: `Target ${target.toLocaleString("id-ID")}`, color: "#f2a600", dashed: true },
          ]}
        />
      </div>
      <div ref={ref} className="relative select-none" onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label="Grafik kalori masuk dan terbakar 7 hari">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" />
              <text x={P.l - 6} y={y(t) + 3} textAnchor="end" fontSize={9} fill="var(--chart-text)">{t >= 1000 ? `${nf(t / 1000, t % 1000 ? 1 : 0)}rb` : t}</text>
            </g>
          ))}
          {days.map((d, i) => {
            const cx = P.l + i * slot + (slot - (bw * 2 + 2)) / 2;
            return (
              <g key={d.day}>
                {hover === i && <rect x={P.l + i * slot + 2} y={P.t} width={slot - 4} height={base - P.t} rx={8} fill="var(--chart-grid)" opacity={0.5} />}
                {d.kcal != null && bar(cx, d.kcal, "var(--series-1)", i)}
                {d.burned != null && bar(cx + bw + 2, d.burned, "var(--series-3)", i)}
                {d.kcal == null && d.burned == null && <circle cx={cx + bw + 1} cy={base - 3} r={1.5} fill="var(--chart-text)" opacity={0.5} />}
                <text x={P.l + i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize={9} fill="var(--chart-text)" fontWeight={i === days.length - 1 ? 700 : 400}>
                  {i === days.length - 1 ? "Hari ini" : hari(d.day)}
                </text>
                <rect
                  x={P.l + i * slot}
                  y={0}
                  width={slot}
                  height={H}
                  fill="transparent"
                  onPointerEnter={() => setHover(i)}
                  onPointerDown={() => setHover(i)}
                />
              </g>
            );
          })}
          <line x1={P.l} x2={W - P.r} y1={y(target)} y2={y(target)} stroke="#f2a600" strokeDasharray="5 4" strokeWidth={1.5} pointerEvents="none" />
          <line x1={P.l} x2={W - P.r} y1={base} y2={base} stroke="var(--chart-grid)" />
        </svg>
        {hd && hover != null && (
          <Tooltip pct={((P.l + hover * slot + slot / 2) / W) * 100}>
            <div className="font-semibold">{hari(hd.day)}, {tgl(hd.day)}</div>
            <div className="tabular-nums">Masuk: <b>{hd.kcal != null ? `${hd.kcal.toLocaleString("id-ID")} kcal` : "belum diisi"}</b></div>
            <div className="tabular-nums">Terbakar: <b>{hd.burned != null ? `${hd.burned.toLocaleString("id-ID")} kcal` : "belum diisi"}</b></div>
            {hd.kcal != null && hd.burned != null && (
              <div className="muted tabular-nums">Selisih: {(hd.kcal - hd.burned).toLocaleString("id-ID")} kcal</div>
            )}
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/* ---------------- Sparkline (tren mini di kartu angka) ---------------- */

export function Sparkline({ values, color = "var(--series-1)" }: { values: number[]; color?: string }) {
  if (values.length < 2) return <div className="h-7" />;
  const W = 100;
  const H = 28;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, 3 + (1 - (v - lo) / span) * (H - 6)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-full overflow-visible" preserveAspectRatio="none" aria-hidden>
      <path d={d} pathLength={1} className="draw" fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r={2.5} fill={color} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* ---------------- Donut ---------------- */

export function Donut({ parts, center, sub }: { parts: { label: string; value: number; color: string }[]; center: string; sub: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const R = 42;
  const C = 2 * Math.PI * R;
  const gap = parts.length > 1 ? 2.5 : 0;
  // Posisi awal tiap potongan = jumlah potongan sebelumnya
  const offsets = parts.map((_, i) => parts.slice(0, i).reduce((a, p) => a + (p.value / total) * C, 0));
  const h = hover != null ? parts[hover] : null;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 110 110" className="size-32 shrink-0 -rotate-90" role="img" aria-label="Komposisi tubuh">
        <circle cx={55} cy={55} r={R} fill="none" stroke="var(--chart-grid)" strokeWidth={14} />
        {parts.map((p, i) => {
          const len = (p.value / total) * C;
          return (
            <circle
              key={p.label}
              cx={55}
              cy={55}
              r={R}
              fill="none"
              stroke={p.color}
              strokeWidth={hover === i ? 17 : 14}
              strokeDasharray={`${Math.max(0, len - gap)} ${C}`}
              strokeDashoffset={-offsets[i]}
              className="cursor-pointer transition-[stroke-width]"
              onPointerEnter={() => setHover(i)}
              onPointerDown={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
            />
          );
        })}
        <g className="rotate-90" style={{ transformOrigin: "55px 55px" }}>
          <text x={55} y={53} textAnchor="middle" fontSize={15} fontWeight={700} fill="currentColor">{h ? `${nf((h.value / total) * 100, 0)}%` : center}</text>
          <text x={55} y={67} textAnchor="middle" fontSize={8} fill="var(--chart-text)">{h ? h.label : sub}</text>
        </g>
      </svg>
      <ul className="flex-1 space-y-2 text-sm">
        {parts.map((p, i) => (
          <li key={p.label} className={`flex items-center gap-2 rounded-lg px-1 transition ${hover === i ? "bg-slate-100 dark:bg-white/5" : ""}`} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
            <Swatch color={p.color} />
            <span className="flex-1">{p.label}</span>
            <span className="font-semibold tabular-nums">{nf(p.value)} kg</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Perbandingan berdua (% perubahan dari awal) ---------------- */

export type CompareSeries = { name: string; color: string; points: { day: string; pct: number }[] };

export function CompareChart({ series, today }: { series: CompareSeries[]; today: string }) {
  const [hoverDay, setHoverDay] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return <p className="muted py-8 text-center text-sm">Grafik muncul setelah ada data timbangan.</p>;
  const W = 340;
  const H = 170;
  const P = { l: 36, r: 46, t: 12, b: 22 };
  const days = [...new Set(all.map((p) => p.day))].sort();
  const x0 = dayNum(days[0]);
  const x1 = Math.max(dayNum(today), x0 + 1);
  let lo = Math.min(0, ...all.map((p) => p.pct));
  let hi = Math.max(0, ...all.map((p) => p.pct));
  const pad = Math.max(0.3, (hi - lo) * 0.15);
  lo -= pad;
  hi += pad;
  const x = (d: string) => P.l + ((dayNum(d) - x0) / (x1 - x0)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const ticks = niceTicks(lo, hi, 3).filter((t) => t > lo && t < hi);

  function onMove(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * W;
    let best = days[0];
    for (const d of days) if (Math.abs(x(d) - sx) < Math.abs(x(best) - sx)) best = d;
    setHoverDay(best);
  }
  // Nilai terakhir yang diketahui per orang sampai hari yang disorot
  const valAt = (s: CompareSeries, d: string) => [...s.points].reverse().find((p) => p.day <= d);

  return (
    <div>
      <div className="mb-2">
        <Legend items={series.map((s) => ({ label: s.name, color: s.color }))} />
      </div>
      <div ref={ref} className="relative touch-pan-y select-none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHoverDay(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label="Perbandingan perubahan berat">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={t === 0 ? 1.5 : 1} />
              <text x={P.l - 6} y={y(t) + 3} textAnchor="end" fontSize={9} fill="var(--chart-text)">{t > 0 ? "+" : ""}{nf(t, t % 1 ? 1 : 0)}%</text>
            </g>
          ))}
          {series.map((s) => {
            if (!s.points.length) return null;
            const d = s.points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.pct).toFixed(1)}`).join(" ");
            const last = s.points[s.points.length - 1];
            return (
              <g key={s.name}>
                <path d={d} pathLength={1} className="draw" fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                <circle cx={x(last.day)} cy={y(last.pct)} r={4} fill={s.color} stroke="var(--chart-surface, white)" strokeWidth={2} />
                <text x={x(last.day) + 7} y={y(last.pct) + 3} fontSize={9} fontWeight={700} fill="currentColor">{s.name}</text>
              </g>
            );
          })}
          {hoverDay && <line x1={x(hoverDay)} x2={x(hoverDay)} y1={P.t} y2={H - P.b} stroke="var(--chart-text)" strokeDasharray="2 3" />}
          <text x={P.l} y={H - 5} fontSize={9} fill="var(--chart-text)">{tgl(days[0])}</text>
          <text x={W - P.r} y={H - 5} textAnchor="end" fontSize={9} fill="var(--chart-text)">{tgl(today)}</text>
        </svg>
        {hoverDay && (
          <Tooltip pct={(x(hoverDay) / W) * 100}>
            <div className="font-semibold">{tgl(hoverDay)}</div>
            {series.map((s) => {
              const v = valAt(s, hoverDay);
              return (
                <div key={s.name} className="flex items-center gap-1.5 tabular-nums">
                  <Swatch color={s.color} /> {s.name}: <b>{v ? `${v.pct > 0 ? "+" : ""}${nf(v.pct)}%` : "–"}</b>
                </div>
              );
            })}
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/* ---------------- Cincin progres ---------------- */

export function Ring({ pct, size = 112, label, sub }: { pct: number; size?: number; label: string; sub: string }) {
  const R = 46;
  const gid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 110 110" style={{ width: size, height: size }} className="shrink-0" role="img" aria-label={`Progres ${label}`}>
      <defs>
        <linearGradient id={`r${gid}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#2fd3a5" />
          <stop offset="100%" stopColor="#2f80ed" />
        </linearGradient>
      </defs>
      <circle cx={55} cy={55} r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={10} />
      <circle
        cx={55}
        cy={55}
        r={R}
        fill="none"
        stroke={`url(#r${gid})`}
        strokeWidth={10}
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={`${Math.max(1.5, Math.min(100, pct))} 100`}
        className="ring-fill"
        transform="rotate(-90 55 55)"
      />
      <text x={55} y={55} textAnchor="middle" fontSize={22} fontWeight={800} fill="white">{label}</text>
      <text x={55} y={71} textAnchor="middle" fontSize={8.5} fill="rgba(255,255,255,0.65)">{sub}</text>
    </svg>
  );
}
