import { History, Info, Ruler, TrendingDown } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import DeleteButton from "@/components/DeleteButton";
import EditSheet from "@/components/EditSheet";
import { DayField, Field } from "@/components/Fields";
import { fmt, signed } from "@/components/Stats";
import { deleteWaist, saveWaist } from "@/app/actions/waist";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { formatDay, todayJakarta } from "@/lib/dates";

export const metadata = { title: "Lingkar perut" };

type Row = { id: number; day: string; cm: number };

/** Batas obesitas sentral (Kemenkes RI / WHO Asia-Pasifik): pria ≥ 90 cm, wanita ≥ 80 cm. */
const batas = (sex: string | null) => (sex === "P" ? 80 : sex === "L" ? 90 : null);

/** Grafik garis sederhana (satu seri) dengan garis batas putus-putus. */
function WaistChart({ rows, limit }: { rows: Row[]; limit: number | null }) {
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

export default async function LingkarPage() {
  const user = await requireUser();
  const today = todayJakarta();
  const rows = (await q<Row>(`SELECT id, day, cm FROM waist_log WHERE username = $1 ORDER BY day, id`, [user.username])).map((r) => ({ ...r, cm: Number(r.cm) }));
  const latest = rows.at(-1) ?? null;
  const prev = rows.length > 1 ? rows.at(-2)! : null;
  const first = rows[0] ?? null;
  const limit = batas(user.sex);
  const over = latest && limit != null ? latest.cm - limit : null;

  return (
    <div className="space-y-4 md:space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Lingkar perut</h1>
        <p className="muted text-sm">Ukur seminggu sekali. Penanda lemak perut (visceral), turun walau timbangan diam.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-6">
        <section className="card space-y-3">
          <h2 className="card-title">
            <Ruler className="size-4 text-brand" /> Terbaru
          </h2>
          {latest ? (
            <>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-4xl font-extrabold tabular-nums">
                    {fmt(latest.cm)} <span className="text-base font-medium text-slate-400">cm</span>
                  </div>
                  <div className="muted text-xs">{formatDay(latest.day, true)}</div>
                </div>
                {over != null && (
                  <span className={`chip text-xs ${over >= 0 ? "bg-red-500/12 text-red-700 dark:text-red-300" : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"}`}>
                    {over >= 0 ? `Di atas batas ${fmt(over)} cm` : "Di bawah batas"}
                  </span>
                )}
              </div>
              <ul className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                <li className="rounded-2xl bg-slate-50 p-2.5 dark:bg-white/5">
                  <div className="muted text-xs">vs ukur sebelumnya</div>
                  <b className={prev ? (latest.cm <= prev.cm ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400") : ""}>
                    {prev ? `${signed(latest.cm - prev.cm)} cm` : "–"}
                  </b>
                </li>
                <li className="rounded-2xl bg-slate-50 p-2.5 dark:bg-white/5">
                  <div className="muted flex items-center gap-1 text-xs">
                    <TrendingDown className="size-3" /> sejak awal
                  </div>
                  <b className={first && first.id !== latest.id ? (latest.cm <= first.cm ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400") : ""}>
                    {first && first.id !== latest.id ? `${signed(latest.cm - first.cm)} cm` : "–"}
                  </b>
                </li>
              </ul>
              <WaistChart rows={rows.slice(-16)} limit={limit} />
            </>
          ) : (
            <p className="muted text-sm">Belum ada data. Ukur dan isi di samping, ukuran pertama jadi titik awal.</p>
          )}
          <p className="muted flex gap-1.5 text-xs leading-relaxed">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            {limit != null
              ? `Batas sehat (Kemenkes/WHO Asia-Pasifik): di bawah ${limit} cm untuk ${user.sex === "P" ? "wanita" : "pria"}. Di atasnya disebut obesitas sentral, risiko diabetes & jantung naik.`
              : "Isi jenis kelamin di Profil untuk melihat batas sehat (pria < 90 cm, wanita < 80 cm)."}
          </p>
        </section>

        <section className="card space-y-3">
          <h2 className="card-title">Catat ukuran</h2>
          <ActionForm action={saveWaist} submitLabel="Simpan" resetOnSuccess>
            <div className="grid grid-cols-2 gap-3">
              <DayField defaultValue={today} max={today} />
              <Field name="cm" label="Lingkar perut" unit="cm" required />
            </div>
          </ActionForm>
          <div className="rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed dark:bg-white/5">
            <b>Cara ukur supaya konsisten:</b>
            <ol className="muted mt-1 list-decimal space-y-0.5 pl-4">
              <li>Pagi, sebelum makan, setelah buang air.</li>
              <li>Berdiri tegak, perut rileks, ukur di akhir buang napas normal.</li>
              <li>Pita melingkar sejajar lantai, setinggi pusar (di antara rusuk terbawah dan tulang panggul).</li>
              <li>Pita pas di kulit, tidak menekan. Ukur 2× lalu ambil rata-ratanya.</li>
            </ol>
          </div>
        </section>
      </div>

      {rows.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-2">
            <History className="size-4 text-brand" /> Riwayat
          </h2>
          <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
            {[...rows].reverse().map((r, i, arr) => {
              const before = arr[i + 1];
              return (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span>
                    <b className="tabular-nums">{fmt(r.cm)} cm</b>
                    <span className="muted block text-xs">
                      {formatDay(r.day, true)}
                      {before ? ` · ${signed(r.cm - before.cm)} cm` : " · titik awal"}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <EditSheet title={`Ubah ukuran ${formatDay(r.day)}`} action={saveWaist}>
                      <input type="hidden" name="id" value={r.id} />
                      <div className="grid grid-cols-2 gap-3">
                        <DayField defaultValue={r.day} max={today} />
                        <Field name="cm" label="Lingkar perut" unit="cm" defaultValue={r.cm} required />
                      </div>
                    </EditSheet>
                    <DeleteButton what={`ukuran ${formatDay(r.day)}`} onDelete={deleteWaist.bind(null, r.id)} />
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
