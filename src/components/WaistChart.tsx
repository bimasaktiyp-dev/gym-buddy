import { fmt } from "./Stats";
import { formatDay } from "@/lib/dates";

export type WaistRow = { id: number; day: string; cm: number };
type Row = WaistRow;

/** Batas obesitas sentral (Kemenkes RI / WHO Asia-Pasifik): pria ≥ 90 cm, wanita ≥ 80 cm. */
export const batas = (sex: string | null) => (sex === "P" ? 80 : sex === "L" ? 90 : null);

/** Grafik garis sederhana (satu seri) dengan garis batas putus-putus. */
export default function WaistChart({ rows, limit }: { rows: Row[]; limit: number | null }) {
  if (rows.length < 2) return <p className="muted text-sm">Grafik muncul setelah 2 kali ukur.</p>;
  const W = 320, H = 150, L = 30, R = 8, T = 10, B = 22;
  const vals = rows.map((r) => r.cm);
  // Garis batas hanya digambar kalau dekat dengan data; kalau jauh, grafik jadi gepeng.
  if (limit != null && Math.min(...vals) - limit > 12) limit = null;
  const lo = Math.floor(Math.min(...vals, limit ?? Infinity) - 2);
  const hi = Math.ceil(Math.max(...vals, limit ?? -Infinity) + 2);
  const x = (i: number) => L + (i / (rows.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const d = rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.cm).toFixed(1)}`).join(" ");
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Tren lingkar perut dari ${fmt(vals[0])} ke ${fmt(vals.at(-1))} cm`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" />
          <text x={L - 4} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize="9" fill="var(--chart-text)">{t}</text>
        </g>
      ))}
      {limit != null && limit > lo && limit < hi && (
        <g>
          <line x1={L} x2={W - R} y1={y(limit)} y2={y(limit)} stroke="var(--chart-text)" strokeDasharray="4 3" />
          <text x={W - R} y={y(limit) - 4} textAnchor="end" fontSize="9" fill="var(--chart-text)">batas {limit} cm</text>
        </g>
      )}
      <path d={d} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {rows.map((r, i) => (
        <circle key={r.id} cx={x(i)} cy={y(r.cm)} r={4} fill="var(--series-1)" stroke="var(--chart-surface, #fff)" strokeWidth={2}>
          <title>{`${formatDay(r.day)}: ${fmt(r.cm)} cm`}</title>
        </circle>
      ))}
      <text x={L} y={H - 4} fontSize="9" fill="var(--chart-text)">{formatDay(rows[0].day)}</text>
      <text x={W - R} y={H - 4} textAnchor="end" fontSize="9" fill="var(--chart-text)">{formatDay(rows.at(-1)!.day)}</text>
    </svg>
  );
}

