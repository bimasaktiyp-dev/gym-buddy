import { BarChart3, Crown, Lock } from "lucide-react";
import { q } from "@/lib/db";
import { addDays, formatDay } from "@/lib/dates";

const nf = (n: number, d = 0) => n.toLocaleString("id-ID", { maximumFractionDigits: d });

/** Rekap gizi 7 hari terakhir (sampai `end`). Akun Free: kalori saja (rata-rata, grafik harian vs target, penyumbang terbesar).
 *  Premium: + protein, lemak, karbo dan grafik protein harian vs target. */
export default async function Rekap({ username, end, proteinTarget, kcalTarget, premium }: { username: string; end: string; proteinTarget: number; kcalTarget: number; premium: boolean }) {
  const start = addDays(end, -6);
  const [days, top] = await Promise.all([
    q<{ day: string; kcal: number; protein: number; fat: number; carb: number }>(
      `SELECT day, sum(kcal) AS kcal, sum(coalesce(protein, 0)) AS protein, sum(coalesce(fat, 0)) AS fat, sum(coalesce(carb, 0)) AS carb
         FROM food_log WHERE username = $1 AND day BETWEEN $2 AND $3 GROUP BY day`,
      [username, start, end],
    ),
    q<{ name: string; kcal: number; n: number }>(
      `SELECT name, sum(kcal) AS kcal, count(*)::int AS n FROM food_log WHERE username = $1 AND day BETWEEN $2 AND $3
        GROUP BY name ORDER BY sum(kcal) DESC LIMIT 5`,
      [username, start, end],
    ),
  ]);
  const byDay = new Map(days.map((d) => [d.day, { kcal: Number(d.kcal), protein: Number(d.protein), fat: Number(d.fat), carb: Number(d.carb) }]));
  const n = byDay.size;
  const avg = (k: "kcal" | "protein" | "fat" | "carb") => (n ? [...byDay.values()].reduce((a, d) => a + d[k], 0) / n : 0);
  const series = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    const d = byDay.get(day);
    return { day, v: d ? (premium ? d.protein : d.kcal) : null };
  });
  const goal = premium ? proteinTarget : kcalTarget;
  const unit = premium ? "g" : "kcal";
  const max = Math.max(goal * 1.25, ...series.map((s) => s.v ?? 0));
  // Protein: bagus kalau mendekati/lewat target. Kalori: bagus kalau tidak lewat target.
  const good = (v: number) => (premium ? v >= goal * 0.9 : v <= goal);
  const totalKcal = [...byDay.values()].reduce((a, d) => a + d.kcal, 0);
  const pAvg = avg("protein");

  return (
    <section id="rekap" className="card min-w-0 scroll-mt-20">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="card-title">
          <BarChart3 className="size-4 text-brand" /> Rekap gizi 7 hari
        </h2>
        <span className="muted text-xs">tercatat {n}/7 hari</span>
      </div>
      {n === 0 ? (
        <p className="muted text-sm">Belum ada makanan tercatat 7 hari terakhir. Rekap muncul setelah kamu mencatat makanan.</p>
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-4 gap-1.5 text-center text-xs">
            {(premium
              ? [
                  { k: "Kalori", v: nf(avg("kcal")), u: "kcal", sub: `target ${nf(kcalTarget)}` },
                  { k: "Protein", v: nf(pAvg), u: "g", sub: `target ${nf(proteinTarget)}` },
                  { k: "Lemak", v: nf(avg("fat")), u: "g" },
                  { k: "Karbo", v: nf(avg("carb")), u: "g" },
                ]
              : [{ k: "Kalori rata-rata", v: nf(avg("kcal")), u: "kcal", sub: `target ${nf(kcalTarget)}` }]
            ).map((x) => (
              <div key={x.k} className={`rounded-2xl bg-slate-50 px-1 py-2 dark:bg-white/5 ${premium ? "" : "col-span-2"}`}>
                <dt className="muted">{x.k}</dt>
                <dd className="font-bold tabular-nums">
                  {x.v}
                  <span className="text-[10px] font-medium text-slate-400"> {x.u}</span>
                </dd>
                {x.sub && <dd className="muted text-[10px]">{x.sub}</dd>}
              </div>
            ))}
            {!premium && (
              <div className="col-span-2 flex items-center gap-2 rounded-2xl border border-dashed border-amber-400/50 px-2.5 py-2 text-left">
                <Lock className="size-4 shrink-0 text-amber-500" />
                <span>
                  <b className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                    <Crown className="size-3" /> Premium
                  </b>
                  <span className="muted text-[11px] leading-tight">Protein, lemak, karbo & target protein harian</span>
                </span>
              </div>
            )}
          </dl>
          <p className="muted -mt-2 text-[11px]">Rata-rata per hari yang ada catatan makannya.</p>

          {/* Harian vs target: Premium = protein, Free = kalori */}
          <div>
            <div className="mb-1.5 flex items-baseline justify-between text-xs">
              <span className="font-semibold">{premium ? "Protein harian" : "Kalori harian"}</span>
              <span className="muted">
                garis = target {nf(goal)} {unit}
              </span>
            </div>
            <div className="relative h-28">
              <div className="absolute inset-x-0 border-t-2 border-dashed border-emerald-500/70" style={{ bottom: `${(goal / max) * 100}%` }} aria-hidden />
              <ul className="absolute inset-0 grid grid-cols-7 items-end gap-1.5">
                {series.map((s) => (
                  <li
                    key={s.day}
                    className="flex h-full flex-col justify-end"
                    title={`${formatDay(s.day)}: ${s.v == null ? "tidak ada catatan" : `${nf(s.v)} ${unit}${premium ? " protein" : ""}`}`}
                  >
                    {s.v == null ? (
                      <span className="mx-auto mb-0.5 block h-1 w-full rounded-full bg-slate-200 dark:bg-white/10" />
                    ) : (
                      <span
                        className={`block w-full rounded-t-[4px] ${good(s.v) ? (premium ? "bg-emerald-500" : "bg-brand") : premium ? "bg-brand" : "bg-orange-500"}`}
                        style={{ height: `${Math.max(3, (s.v / max) * 100)}%` }}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <ul className="mt-1 grid grid-cols-7 gap-1.5 text-center text-[10px] tabular-nums">
              {series.map((s) => (
                <li key={s.day}>
                  <span className="block font-semibold">{s.v == null ? "–" : nf(s.v)}</span>
                  <span className="muted">{formatDay(s.day)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs">
              {premium
                ? pAvg >= proteinTarget * 0.9
                  ? "Protein sudah cukup, pertahankan. Ini yang menjaga otot tetap ada selama defisit."
                  : `Protein rata-rata kurang ${nf(proteinTarget - pAvg)} g/hari. Tambah lauk: telur, dada ayam, ikan, tahu/tempe, atau susu.`
                : avg("kcal") <= kcalTarget
                  ? "Rata-rata kalori masih di bawah target. Pertahankan, catat semua yang dimakan biar angkanya jujur."
                  : `Rata-rata kalori lewat ${nf(avg("kcal") - kcalTarget)} kcal/hari dari target. Cek penyumbang terbesar di bawah.`}
            </p>
          </div>

          {/* Penyumbang kalori */}
          <div>
            <p className="mb-1.5 text-xs font-semibold">Penyumbang kalori terbesar minggu ini</p>
            <ol className="space-y-1.5 text-sm">
              {top.map((t, i) => {
                const pct = totalKcal ? (Number(t.kcal) / totalKcal) * 100 : 0;
                return (
                  <li key={t.name} className="flex items-center gap-2">
                    <span className="muted w-4 text-xs tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2">
                        <span className="truncate">{t.name}</span>
                        <span className="shrink-0 tabular-nums">
                          {nf(Number(t.kcal))} kcal <span className="muted text-xs">· {nf(pct)}%</span>
                        </span>
                      </span>
                      <span className="mt-0.5 block h-1.5 rounded-full bg-slate-100 dark:bg-white/5">
                        <span className="block h-full rounded-full bg-orange-400" style={{ width: `${pct}%` }} />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
