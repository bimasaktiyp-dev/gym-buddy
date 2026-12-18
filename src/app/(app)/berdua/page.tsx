import { Activity, Clock, Dumbbell, Flame, HeartHandshake, Lock, Mail, Ruler, Send, Utensils } from "lucide-react";
import Link from "next/link";
import { q } from "@/lib/db";
import { isPremium } from "@/lib/premium";
import ActionForm from "@/components/ActionForm";
import { RespondButtons, SmallAction } from "@/components/BuddyButtons";
import { CompareChart, WeightTrend, type CompareSeries } from "@/components/Charts";
import { MainStats, ProgressBar, fmt, signed } from "@/components/Stats";
import { inviteBuddy } from "@/app/actions/buddy";
import { getAllUsers, requireUser } from "@/lib/auth";
import { MAX_BUDDIES, getBuddyState } from "@/lib/buddy";
import { getOverview } from "@/lib/data";
import { formatDay } from "@/lib/dates";

export const metadata = { title: "Buddy" };

// Warna ikut orangnya: kamu selalu warna 1, buddy sesuai urutan jadi buddy.
const SERI = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)", "var(--series-6)"];

export default async function BuddyPage() {
  const me = await requireUser();
  const [state, users] = await Promise.all([getBuddyState(me.username), getAllUsers()]);
  const byName = new Map(users.map((u) => [u.username, u]));
  const people = [me, ...state.buddies.map((b) => byName.get(b.username)!).filter(Boolean)];
  const all = await Promise.all(
    people.map(async (u, i) => {
      const [o, waist] = await Promise.all([
        getOverview(u.username, u.milestone_pct),
        q<{ day: string; cm: number }>(`SELECT day, cm FROM waist_log WHERE username = $1 ORDER BY day DESC, id DESC LIMIT 2`, [u.username]),
      ]);
      return { u, color: SERI[i % SERI.length], o, waist: waist.map((w) => ({ day: w.day, cm: Number(w.cm) })) };
    }),
  );
  // Komposisi tubuh (OKOK) hanya terlihat kalau yang melihat Premium dan pemilik datanya juga Premium.
  const viewerPremium = isPremium(me);
  const today = all[0]?.o.today ?? "";
  const slotsLeft = MAX_BUDDIES - state.used;

  // Persen perubahan dari titik awal masing-masing, supaya adil walau berat beda jauh.
  const compare: CompareSeries[] = all.map(({ u, o, color }) => {
    const start = o.milestone?.start;
    return {
      name: u.username === me.username ? "Kamu" : u.display_name,
      color,
      points: start ? o.series.map((p) => ({ day: p.day, pct: ((p.avg7 - start) / start) * 100 })) : [],
    };
  });
  const ordered = all;
  const hasBuddy = state.buddies.length > 0;

  return (
    <div className="space-y-4 md:space-y-6">
      <header className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gym buddy</h1>
          <p className="muted text-sm">Saling pantau, saling semangatin.</p>
        </div>
        <span className="chip bg-brand/10 text-brand dark:text-[#6aa8ff]">
          <HeartHandshake className="size-3.5" /> {state.buddies.length}/{MAX_BUDDIES}
        </span>
      </header>

      {/* Undangan masuk */}
      {state.incoming.map((inv) => (
        <section key={inv.id} className="card border-brand/40 bg-brand/5 dark:bg-brand/10">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-brand to-mint text-lg font-bold text-white">{inv.display_name[0]}</span>
            <p className="flex-1 text-sm">
              <b>{inv.display_name}</b> mengundang kamu untuk menjadi <b>gym buddy</b>.
              <span className="muted block text-xs">Kalau diterima, kalian bisa saling lihat progres berat, komposisi tubuh, dan latihan.</span>
            </p>
          </div>
          <RespondButtons id={inv.id} />
        </section>
      ))}

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {/* Undang */}
        <section className="card">
          <h2 className="card-title mb-2">
            <Send className="size-4 text-brand" /> Undang gym buddy
          </h2>
          {slotsLeft <= 0 ? (
            <p className="muted text-sm">Sudah {MAX_BUDDIES} buddy/undangan. Hapus salah satu untuk mengundang yang lain.</p>
          ) : state.candidates.length === 0 ? (
            <p className="muted text-sm">Semua anggota sudah jadi buddy atau sudah diundang. Minta master menambah anggota baru.</p>
          ) : (
            <ActionForm action={inviteBuddy} submitLabel="Kirim undangan">
              <select name="to" className="input" required defaultValue="">
                <option value="" disabled>Pilih anggota</option>
                {state.candidates.map((c) => (
                  <option key={c.username} value={c.username}>
                    {c.display_name} (@{c.username})
                  </option>
                ))}
              </select>
              <p className="muted text-xs">Dia harus menyetujui dulu. Sisa slot: {slotsLeft}.</p>
            </ActionForm>
          )}
        </section>

        {/* Daftar buddy & undangan keluar */}
        <section className="card">
          <h2 className="card-title mb-2">
            <Mail className="size-4 text-brand" /> Buddy & undangan
          </h2>
          {!hasBuddy && state.outgoing.length === 0 && <p className="muted text-sm">Belum ada gym buddy. Undang seseorang dulu ya.</p>}
          <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
            {state.buddies.map((b, i) => (
              <li key={b.id} className="flex items-center gap-3 py-2.5">
                <span className="flex size-8 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: SERI[(i + 1) % SERI.length] }}>
                  {b.display_name[0]}
                </span>
                <span className="flex-1">
                  <b>{b.display_name}</b>
                  <span className="muted block text-xs">gym buddy</span>
                </span>
                <SmallAction id={b.id} kind="remove" name={b.display_name} />
              </li>
            ))}
            {state.outgoing.map((o) => (
              <li key={o.id} className="flex items-center gap-3 py-2.5">
                <span className="flex size-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-500 dark:bg-white/10">{o.display_name[0]}</span>
                <span className="flex-1">
                  <b>{o.display_name}</b>
                  <span className="muted flex items-center gap-1 text-xs">
                    <Clock className="size-3" /> menunggu persetujuan
                  </span>
                </span>
                <SmallAction id={o.id} kind="cancel" name={o.display_name} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      {!hasBuddy ? null : (
      <>
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <section className="hero">
          <h2 className="relative text-sm font-semibold text-white/70">Progres milestone</h2>
          <div className="relative mt-3 space-y-4">
            {ordered.map(({ u, o }) => (
              <div key={u.username} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <span className="flex size-7 items-center justify-center rounded-full bg-white/15 text-xs">{u.display_name[0]}</span>
                    {u.display_name}
                    {o.streak > 0 && (
                      <span className="chip bg-amber-400/20 px-2 py-0.5 text-[10px] text-amber-200">
                        <Flame className="size-3" /> {o.streak}
                      </span>
                    )}
                  </span>
                  <span className="text-lg font-bold tabular-nums">{o.milestone ? `${Math.round(o.milestone.pct)}%` : "–"}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-mint to-brand" style={{ width: `${Math.max(2, Math.min(100, o.milestone?.pct ?? 0))}%` }} />
                </div>
                <p className="text-xs text-white/60 tabular-nums">
                  {o.milestone
                    ? `${fmt(o.milestone.start)} → ${fmt(o.milestone.current)} kg (${signed(-o.milestone.lost)} kg) · target ${fmt(o.milestone.target)} kg`
                    : "Belum ada data timbangan."}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Perubahan berat (%)</h2>
          <p className="muted mb-2 text-xs">Dari titik awal masing-masing, rata-rata 7 hari. Makin ke bawah makin bagus.</p>
          <CompareChart series={compare} today={today} />
        </section>
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {ordered.map(({ u, o, color, waist }) => (
          <section key={u.username} className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2.5 text-lg font-bold">
                <span className="flex size-9 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: color }}>
                  {u.display_name[0]}
                </span>
                {u.display_name}
              </h2>
              <span className="text-right">
                <span className="block text-xl font-bold tabular-nums">
                  {fmt(o.currentAvg)}
                  <span className="ml-1 text-xs font-medium text-slate-400">kg</span>
                </span>
                <span className="muted text-[11px]">rata-rata 7 hari</span>
              </span>
            </div>

            <WeightTrend series={o.series} today={o.today} target={o.milestone?.target} color={color} />

            {o.latest && isPremium(u) && !viewerPremium ? (
              <p className="flex items-center gap-2 rounded-2xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                <Lock className="size-3.5 shrink-0" />
                <span>
                  Komposisi tubuh (lemak, otot, V-fat) hanya terlihat oleh akun Premium.{" "}
                  <Link href="/komposisi" className="font-semibold underline">
                    Lihat Premium
                  </Link>
                </span>
              </p>
            ) : o.latest && isPremium(u) ? (
              <div>
                <p className="muted mb-2 text-xs">
                  Body comp {formatDay(o.latest.day)}
                  {o.prev ? ` vs ${formatDay(o.prev.day)}` : ""}
                </p>
                <MainStats comps={o.comps} latest={o.latest} prev={o.prev} />
              </div>
            ) : (
              <p className="muted text-sm">Versi standar (tanpa data komposisi tubuh OKOK).</p>
            )}

            {waist[0] && (
              <p className="flex items-center gap-2 text-sm">
                <Ruler className="size-4 shrink-0 text-brand" />
                <span>
                  Lingkar perut <b className="tabular-nums">{fmt(waist[0].cm)} cm</b>
                  {waist[1] && (
                    <span className={`ml-1 text-xs tabular-nums ${waist[0].cm <= waist[1].cm ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                      ({signed(waist[0].cm - waist[1].cm, 1)} cm)
                    </span>
                  )}
                  <span className="muted text-xs"> · {formatDay(waist[0].day)}</span>
                </span>
              </p>
            )}

            <dl className="grid grid-cols-4 gap-2 text-center">
              {[
                { i: Utensils, t: "Kalori", v: o.week.kcalAvg != null ? Math.round(o.week.kcalAvg).toLocaleString("id-ID") : "–", s: `${o.week.kcalDays}/7 hari` },
                { i: Flame, t: "Terbakar", v: o.week.burnedAvg != null ? Math.round(o.week.burnedAvg).toLocaleString("id-ID") : "–", s: "rata-rata" },
                { i: Activity, t: "Kardio", v: `${o.week.cardioCount}x`, s: `${o.week.cardioKcal.toLocaleString("id-ID")} kcal` },
                { i: Dumbbell, t: "Gym", v: `${o.week.gymCount}x`, s: "7 hari" },
              ].map(({ i: I, t, v, s }) => (
                <div key={t} className="rounded-2xl bg-slate-50 p-2 dark:bg-navy-950/60">
                  <dt className="muted flex items-center justify-center gap-1 text-[10px] font-medium">
                    <I className="size-3" /> {t}
                  </dt>
                  <dd className="mt-0.5 text-sm font-bold tabular-nums">{v}</dd>
                  <dd className="muted text-[10px]">{s}</dd>
                </div>
              ))}
            </dl>
            {o.milestone && <ProgressBar pct={o.milestone.pct} />}
          </section>
        ))}
      </div>
      </>
      )}
    </div>
  );
}
