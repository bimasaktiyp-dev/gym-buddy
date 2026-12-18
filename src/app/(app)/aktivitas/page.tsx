import Link from "next/link";
import { BarChart3, ChevronRight, Clock, Dumbbell, Flame, HeartPulse, ListChecks, Plus, Trophy } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import DeleteButton from "@/components/DeleteButton";
import EditSheet from "@/components/EditSheet";
import { CardioFields } from "@/components/Fields";
import { SportIcon } from "@/components/SportIcon";
import { deleteCardio, saveCardio } from "@/app/actions/data";
import { RANGES, getActivities, summarize, weekly, type Activity, type RangeKey } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { JENIS_KARDIO, WARNA_SPORT } from "@/lib/constants";
import { formatDay } from "@/lib/dates";
import WeeklyChart from "./WeeklyChart";

export const metadata = { title: "Olahraga" };

const BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const nama = (k: string) => JENIS_KARDIO[k] ?? k;
const durasi = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} j ${Math.round(m % 60)} m` : `${Math.round(m)} mnt`);
const angka = (n: number) => Math.round(n).toLocaleString("id-ID");

export default async function AktivitasPage({ searchParams }: { searchParams: Promise<{ sport?: string; range?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const range: RangeKey = sp.range && sp.range in RANGES ? (sp.range as RangeKey) : "90";
  const { today, all } = await getActivities(user.username, range);
  const perSport = summarize(all);
  const sport = sp.sport && perSport.some((s) => s.kind === sp.sport) ? sp.sport : "semua";
  const list = sport === "semua" ? all : all.filter((a) => a.kind === sport);
  const total = summarize(list.map((a) => ({ ...a, kind: "x" })))[0];
  const kinds = sport === "semua" ? perSport.map((s) => s.kind) : [sport];
  const nWeeks = range === "30" ? 5 : 12;
  const weeks = weekly(list, today, nWeeks);
  const href = (p: { sport?: string; range?: string }) => {
    const u = new URLSearchParams();
    const s = p.sport ?? sport;
    const r = p.range ?? range;
    if (s !== "semua") u.set("sport", s);
    if (r !== "90") u.set("range", r);
    const qs = u.toString();
    return qs ? `/aktivitas?${qs}` : "/aktivitas";
  };

  // Kelompok per bulan untuk daftar
  const byMonth = new Map<string, Activity[]>();
  for (const a of list) {
    const k = a.day.slice(0, 7);
    byMonth.set(k, [...(byMonth.get(k) ?? []), a]);
  }
  const maxKcal = Math.max(1, ...perSport.map((s) => s.kcal));
  const bestKcal = list.reduce<Activity | null>((b, a) => ((a.active_kcal ?? 0) > (b?.active_kcal ?? 0) ? a : b), null);
  const longest = list.reduce<Activity | null>((b, a) => ((a.duration_min ?? 0) > (b?.duration_min ?? 0) ? a : b), null);

  return (
    <div className="space-y-4 md:space-y-6">
      <header className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Olahraga</h1>
          <p className="muted text-sm">Catat & lihat semua olahraga, dikelompokkan per sport.</p>
        </div>
      </header>

      <details id="catat" className="card group" open={all.length === 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-full bg-brand text-white">
            <Plus className="size-4" />
          </span>
          Catat olahraga
          <span className="muted ml-auto text-xs font-normal group-open:hidden">pilih sport & isi datanya</span>
        </summary>
        <div className="mt-3">
          <ActionForm action={saveCardio} submitLabel="Simpan olahraga" resetOnSuccess>
            <CardioFields />
          </ActionForm>
          <Link href="/gym" className="mt-3 flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2.5 text-sm dark:bg-white/5">
            <Dumbbell className="size-4 text-brand" />
            <span className="flex-1">Gym dengan beban per gerakan? Catat di menu Gym</span>
            <ChevronRight className="size-4 text-slate-400" />
          </Link>
        </div>
      </details>

      {/* Filter: periode + sport (link biasa, tanpa JS → cepat) */}
      <nav className="space-y-2" aria-label="Filter">
        <div className="flex gap-1 rounded-2xl bg-slate-200/60 p-1 dark:bg-white/5">
          {(Object.keys(RANGES) as RangeKey[]).map((r) => (
            <Link
              key={r}
              href={href({ range: r })}
              scroll={false}
              className={`flex-1 rounded-xl py-1.5 text-center text-xs font-semibold transition ${r === range ? "bg-white text-slate-900 shadow-sm dark:bg-navy-800 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}
            >
              {RANGES[r]}
            </Link>
          ))}
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          <Link
            href={href({ sport: "semua" })}
            scroll={false}
            className={`chip shrink-0 border py-1.5 ${sport === "semua" ? "border-brand bg-brand/10 text-brand dark:text-[#6aa8ff]" : "border-slate-200 dark:border-white/10"}`}
          >
            Semua · {all.length}
          </Link>
          {perSport.map((s) => (
            <Link
              key={s.kind}
              href={href({ sport: s.kind })}
              scroll={false}
              className={`chip shrink-0 gap-1.5 border py-1 pl-1 ${sport === s.kind ? "border-brand bg-brand/10 text-brand dark:text-[#6aa8ff]" : "border-slate-200 dark:border-white/10"}`}
            >
              <SportIcon kind={s.kind} size={22} />
              {nama(s.kind)} · {s.count}
            </Link>
          ))}
        </div>
      </nav>

      {all.length === 0 ? (
        <section className="card text-center">
          <p className="font-semibold">Belum ada aktivitas di periode ini.</p>
          <p className="muted mt-1 text-sm">Catat di atas, atau upload screenshot olahraga dari Huawei Health.</p>
          <div className="mt-3 flex justify-center gap-2">
            <Link href="/upload" className="btn-ghost press px-4 py-2 text-sm">Upload screenshot</Link>
          </div>
        </section>
      ) : (
        <>
          {/* Ringkasan */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { icon: ListChecks, label: "Sesi", value: angka(total?.count ?? 0), sub: RANGES[range] },
              { icon: Clock, label: "Total durasi", value: total?.minutes ? durasi(total.minutes) : "–", sub: total?.count ? `±${durasi((total.minutes || 0) / total.count)} / sesi` : "" },
              { icon: Flame, label: "Kalori aktif", value: total?.kcal ? `${angka(total.kcal)}` : "–", sub: "kcal" },
              { icon: HeartPulse, label: "Rata-rata HR", value: total?.hrAvg ? `${total.hrAvg}` : "–", sub: "bpm" },
            ].map((t) => (
              <div key={t.label} className="card p-3.5">
                <div className="muted flex items-center gap-1.5 text-xs">
                  <t.icon className="size-3.5" /> {t.label}
                </div>
                <div className="mt-1 text-xl font-bold tabular-nums">{t.value}</div>
                <div className="muted text-[11px]">{t.sub}</div>
              </div>
            ))}
          </section>

          <div className="grid gap-4 md:grid-cols-2 md:gap-6">
            {/* Per sport */}
            {sport === "semua" && (
              <section className="card">
                <h2 className="card-title mb-3">
                  <Trophy className="size-4 text-brand" /> Per sport
                </h2>
                <ul className="space-y-3">
                  {perSport.map((s) => (
                    <li key={s.kind}>
                      <Link href={href({ sport: s.kind })} scroll={false} className="flex items-center gap-3">
                        <SportIcon kind={s.kind} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2 text-sm">
                            <b>{nama(s.kind)}</b>
                            <span className="font-semibold tabular-nums">{s.kcal ? `${angka(s.kcal)} kcal` : "–"}</span>
                          </span>
                          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                            <span className="bar-fill block h-full rounded-full" style={{ width: `${(s.kcal / maxKcal) * 100}%`, background: WARNA_SPORT[s.kind] }} />
                          </span>
                          <span className="muted mt-1 block text-xs">
                            {s.count} sesi{s.minutes ? ` · ${durasi(s.minutes)}` : ""}
                            {s.hrAvg ? ` · HR ${s.hrAvg}` : ""} · terakhir {formatDay(s.last)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Grafik mingguan */}
            <section className={`card ${sport === "semua" ? "" : "md:col-span-2"}`}>
              <h2 className="card-title mb-3">
                <BarChart3 className="size-4 text-brand" /> Sesi per minggu <span className="muted text-xs font-normal">· {nWeeks} minggu terakhir</span>
              </h2>
              <WeeklyChart weeks={weeks} kinds={kinds} names={JENIS_KARDIO} colors={WARNA_SPORT} />
              {(bestKcal?.active_kcal || longest?.duration_min) && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  {bestKcal?.active_kcal ? (
                    <div className="rounded-2xl bg-slate-50 p-2.5 dark:bg-white/5">
                      <div className="muted">Kalori terbanyak</div>
                      <b className="tabular-nums">{angka(bestKcal.active_kcal)} kcal</b>
                      <div className="muted">{nama(bestKcal.kind)} · {formatDay(bestKcal.day)}</div>
                    </div>
                  ) : null}
                  {longest?.duration_min ? (
                    <div className="rounded-2xl bg-slate-50 p-2.5 dark:bg-white/5">
                      <div className="muted">Sesi terlama</div>
                      <b className="tabular-nums">{durasi(longest.duration_min)}</b>
                      <div className="muted">{nama(longest.kind)} · {formatDay(longest.day)}</div>
                    </div>
                  ) : null}
                </div>
              )}
            </section>
          </div>

          {/* Daftar, dikelompokkan per bulan */}
          {[...byMonth.entries()].map(([month, items]) => {
            const t = summarize(items.map((a) => ({ ...a, kind: "x" })))[0];
            return (
              <section key={month} className="card p-0">
                <div className="flex items-baseline justify-between border-b border-slate-100 px-4 py-3 dark:border-white/5">
                  <h2 className="font-semibold">
                    {BULAN_PANJANG[Number(month.slice(5, 7)) - 1]} {month.slice(0, 4)}
                  </h2>
                  <span className="muted text-xs tabular-nums">
                    {t.count} sesi{t.minutes ? ` · ${durasi(t.minutes)}` : ""}
                    {t.kcal ? ` · ${angka(t.kcal)} kcal` : ""}
                  </span>
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-white/5">
                  {items.map((a) => (
                    <li key={`${a.id ?? (a.gym_id ? `s${a.gym_id}` : "g")}-${a.day}`} className="flex items-start gap-3 px-4 py-3">
                      <SportIcon kind={a.kind} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <b className="text-sm">{a.title ?? nama(a.kind)}</b>
                          <span className="muted shrink-0 text-xs">
                            {formatDay(a.day, true)}
                            {a.start_time ? ` · ${a.start_time}` : ""}
                          </span>
                        </div>
                        {a.id == null && !a.gym_id ? (
                          <p className="muted text-xs">Dicentang &quot;gym&quot; di catatan harian (tanpa detail durasi/kalori).</p>
                        ) : (
                          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs tabular-nums">
                            {a.duration_min != null && <span><Clock className="mr-0.5 inline size-3 text-slate-400" />{durasi(a.duration_min)}</span>}
                            {a.active_kcal != null && <span><Flame className="mr-0.5 inline size-3 text-orange-500" />{angka(a.active_kcal)} kcal</span>}
                            {a.avg_hr != null && <span><HeartPulse className="mr-0.5 inline size-3 text-rose-500" />{a.avg_hr} bpm</span>}
                            {a.aerobic_te != null && <span className="muted">TE {a.aerobic_te.toLocaleString("id-ID")}</span>}
                            {a.training_load != null && <span className="muted">load {a.training_load}</span>}
                            {a.recovery_h != null && <span className="muted">pulih {a.recovery_h} j</span>}
                          </div>
                        )}
                      </div>
                      {a.gym_id && (
                        <Link href="/gym" className="inline-flex h-8 shrink-0 items-center rounded-full border border-brand/30 px-2.5 text-xs font-medium text-brand dark:text-[#6aa8ff]">
                          detail
                        </Link>
                      )}
                      {a.id != null && (
                        <span className="flex shrink-0 flex-col items-end gap-1.5">
                          <EditSheet title={`Ubah ${nama(a.kind)}`} action={saveCardio}>
                            <input type="hidden" name="id" value={a.id} />
                            <CardioFields d={{ ...a, duration_min: a.duration_min ?? undefined }} day={a.day} />
                          </EditSheet>
                          <DeleteButton what={`${nama(a.kind)} ${formatDay(a.day)}`} onDelete={deleteCardio.bind(null, a.id)} />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {list.length === 0 && <p className="muted text-center text-sm">Tidak ada {nama(sport)} di periode ini.</p>}
        </>
      )}
    </div>
  );
}
