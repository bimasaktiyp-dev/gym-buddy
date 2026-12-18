import Link from "next/link";
import { ClipboardList, Dumbbell, History, Info, TrendingUp, Zap } from "lucide-react";
import DeleteButton from "@/components/DeleteButton";
import EditSheet from "@/components/EditSheet";
import { deleteGymSession, deleteGymTemplate, saveGymSession, saveGymTemplate } from "@/app/actions/gym";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { addDays, formatDay, todayJakarta } from "@/lib/dates";
import { exKey, lastByExercise, parseJson, RPE_LABEL, setText, topSet, volume, type GymSession, type GymTemplate } from "@/lib/gym";
import { NewProgram, ProgramFields, SessionFields, SessionLogger } from "./GymForms";

export const metadata = { title: "Gym" };

type Raw = Omit<GymSession, "exercises"> & { exercises: string };

export default async function GymPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const user = await requireUser();
  const today = todayJakarta();
  const sp = await searchParams;
  const [tRows, sRows] = await Promise.all([
    q<{ id: number; name: string; exercises: string }>(`SELECT id, name, exercises FROM gym_template WHERE username = $1 ORDER BY created_at, id`, [user.username]),
    q<Raw>(
      `SELECT id, day, title, duration_min, rpe, active_kcal, template_id, note, exercises FROM gym_session
        WHERE username = $1 AND day >= $2 ORDER BY day DESC, id DESC`,
      [user.username, addDays(today, -365)],
    ),
  ]);
  const templates: GymTemplate[] = tRows.map((t) => ({ ...t, exercises: parseJson(t.exercises, []) }));
  const sessions: GymSession[] = sRows.map((s) => ({ ...s, exercises: parseJson(s.exercises, []) }));
  const last = lastByExercise(sessions);

  // Program yang dipilih: dari ?p=, atau "q" = mode cepat. Default: program setelah yang terakhir dipakai (rotasi A → B → C).
  const lastT = sessions.find((s) => s.template_id)?.template_id;
  const nextIdx = lastT ? (templates.findIndex((t) => t.id === lastT) + 1) % Math.max(1, templates.length) : 0;
  const picked = sp.p === "q" ? null : (templates.find((t) => String(t.id) === sp.p) ?? templates[nextIdx] ?? null);

  // Progres per gerakan: set terberat sesi terakhir vs sesi sebelumnya + rekor
  const prog = new Map<string, { name: string; hist: { day: string; top: ReturnType<typeof topSet>; vol: number }[] }>();
  for (const s of [...sessions].reverse()) {
    for (const e of s.exercises) {
      const k = exKey(e.name);
      const p = prog.get(k) ?? { name: e.name, hist: [] };
      p.hist.push({ day: s.day, top: topSet(e.sets), vol: volume(e.sets) });
      prog.set(k, p);
    }
  }
  const progress = [...prog.values()]
    .map((p) => {
      const lastH = p.hist.at(-1)!;
      const prevH = p.hist.at(-2) ?? null;
      const best = p.hist.reduce((b, h) => ((h.top?.kg ?? 0) > (b?.top?.kg ?? 0) ? h : b), p.hist[0]);
      const diff = prevH && lastH.top?.kg != null && prevH.top?.kg != null ? lastH.top.kg - prevH.top.kg : null;
      return { ...p, lastH, prevH, best, diff };
    })
    .sort((a, b) => b.lastH.day.localeCompare(a.lastH.day));

  const week = sessions.filter((s) => s.day >= addDays(today, -6));

  return (
    <div className="space-y-4 md:space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Gym</h1>
        <p className="muted text-sm">Program dari pelatih + catatan beban tiap latihan. {week.length ? `${week.length}x latihan 7 hari terakhir.` : ""}</p>
      </header>

      <details className="card group text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
          <Info className="size-4 text-brand" /> Gunanya buat apa?
          <span className="muted ml-auto text-xs font-normal group-open:hidden">buka</span>
        </summary>
        <ul className="muted mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
          <li><b>Jaga otot selama diet.</b> Kalau beban di gerakan utama tetap atau naik saat berat turun, artinya yang turun lemak, bukan otot.</li>
          <li><b>Progres kelihatan.</b> Tiap latihan, angka terakhir muncul di kotak, jadi tahu kapan beban bisa dinaikkan (progressive overload).</li>
          <li><b>Bahan buat pelatih.</b> Riwayat beban & RPE bisa ditunjukkan ke PT untuk atur program berikutnya.</li>
          <li>Program cukup diketik sekali. Tidak punya program? Pakai <b>Mode cepat</b>: durasi + RPE saja.</li>
        </ul>
      </details>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-6">
        {/* Catat latihan */}
        <section className="card min-w-0 space-y-3" id="latihan">
          <h2 className="card-title">
            <Dumbbell className="size-4 text-brand" /> Catat latihan
          </h2>
          <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" aria-label="Pilih program">
            {templates.map((t) => (
              <Link
                key={t.id}
                href={`/gym?p=${t.id}#latihan`}
                scroll={false}
                className={`chip shrink-0 border py-1.5 ${picked?.id === t.id ? "border-brand bg-brand/10 text-brand dark:text-[#6aa8ff]" : "border-slate-200 dark:border-white/10"}`}
              >
                {t.name}
              </Link>
            ))}
            <Link
              href="/gym?p=q#latihan"
              scroll={false}
              className={`chip shrink-0 gap-1 border py-1.5 ${!picked ? "border-brand bg-brand/10 text-brand dark:text-[#6aa8ff]" : "border-slate-200 dark:border-white/10"}`}
            >
              <Zap className="size-3.5" /> Mode cepat
            </Link>
          </nav>
          {!templates.length && (
            <p className="rounded-2xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              Belum ada program. Ketik program dari pelatih di <a href="#program" className="font-semibold underline">bagian Program</a>, atau catat pakai mode cepat di bawah.
            </p>
          )}
          <SessionLogger template={picked} last={last} today={today} />
        </section>

        <div className="min-w-0 space-y-4 md:space-y-6">
          {/* Progres */}
          <section className="card">
            <h2 className="card-title mb-2">
              <TrendingUp className="size-4 text-brand" /> Progres beban
            </h2>
            {progress.length === 0 ? (
              <p className="muted text-sm">Muncul setelah latihan pertama dengan beban tercatat.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
                {progress.slice(0, 12).map((p) => (
                  <li key={p.name} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <b className="block truncate">{p.name}</b>
                      <span className="muted text-xs">
                        {formatDay(p.lastH.day)} · rekor {setText(p.best.top)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <b className="block">{setText(p.lastH.top)}</b>
                      {p.diff != null && (
                        <span className={`text-xs font-semibold ${p.diff > 0 ? "text-emerald-600 dark:text-emerald-400" : p.diff < 0 ? "text-red-600 dark:text-red-400" : "muted"}`}>
                          {p.diff > 0 ? `▲ +${p.diff.toLocaleString("id-ID")} kg` : p.diff < 0 ? `▼ ${p.diff.toLocaleString("id-ID")} kg` : "sama"}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Program */}
          <section className="card space-y-3" id="program">
            <h2 className="card-title">
              <ClipboardList className="size-4 text-brand" /> Program dari pelatih
            </h2>
            {templates.length > 0 && (
              <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
                {templates.map((t) => (
                  <li key={t.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <b>{t.name}</b>
                      <span className="flex shrink-0 items-center gap-2">
                        <EditSheet title={`Ubah ${t.name}`} action={saveGymTemplate}>
                          <ProgramFields t={t} />
                        </EditSheet>
                        <DeleteButton what={`program ${t.name}`} onDelete={deleteGymTemplate.bind(null, t.id)} />
                      </span>
                    </div>
                    <p className="muted mt-0.5 text-xs leading-relaxed">{t.exercises.map((e) => `${e.name} ${e.sets}×${e.reps}`).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            )}
            <details className="rounded-2xl bg-slate-50 p-3 dark:bg-white/5" open={templates.length === 0}>
              <summary className="cursor-pointer text-sm font-semibold">+ Tambah program</summary>
              <div className="mt-3">
                <NewProgram />
              </div>
            </details>
          </section>
        </div>
      </div>

      {/* Riwayat */}
      <section className="card">
        <h2 className="card-title mb-2">
          <History className="size-4 text-brand" /> Riwayat latihan
        </h2>
        {sessions.length === 0 && <p className="muted text-sm">Belum ada latihan tercatat.</p>}
        <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
          {sessions.slice(0, 30).map((s) => (
            <li key={s.id} className="py-2.5">
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <b>{s.title}</b>
                  <span className="muted block text-xs">
                    {formatDay(s.day, true)}
                    {s.duration_min ? ` · ${s.duration_min} mnt` : ""}
                    {s.rpe ? ` · RPE ${s.rpe} (${RPE_LABEL[s.rpe].toLowerCase()})` : ""}
                    {s.active_kcal ? ` · ${s.active_kcal.toLocaleString("id-ID")} kcal` : ""}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <EditSheet title={`Ubah latihan ${formatDay(s.day)}`} action={saveGymSession}>
                    <SessionFields s={s} last={last} today={today} />
                  </EditSheet>
                  <DeleteButton what={`latihan ${formatDay(s.day)}`} onDelete={deleteGymSession.bind(null, s.id)} />
                </span>
              </div>
              {s.exercises.length > 0 && (
                <ul className="muted mt-1 space-y-0.5 text-xs tabular-nums">
                  {s.exercises.map((e, i) => (
                    <li key={i}>
                      <span className="font-medium text-slate-700 dark:text-slate-200">{e.name}</span>: {e.sets.map((x) => setText(x)).join(", ")}
                    </li>
                  ))}
                </ul>
              )}
              {s.note && <p className="mt-0.5 text-xs italic text-slate-500">“{s.note}”</p>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
