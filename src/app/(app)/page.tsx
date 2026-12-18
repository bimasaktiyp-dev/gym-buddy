import Link from "next/link";
import { Activity, ChevronRight, Crown, Flame, Footprints, Lock, Moon, Ruler, Scale, Utensils, Zap } from "lucide-react";
import DayFlags from "@/components/DayFlags";
import QuickActions from "@/components/QuickActions";
import { getIncomingInvites } from "@/lib/buddy";
import DeficitGauge from "@/components/DeficitGauge";
import DeficitCard from "@/components/DeficitCard";
import { baseBurn, dayDeficit, dayFractionWib } from "@/lib/deficit";
import { CountUp, Reveal } from "@/components/Motion";
import { Donut, EnergyBars, Ring, WeightTrend } from "@/components/Charts";
import { MainStats, ProgressBar, fmt, signed } from "@/components/Stats";
import { requireUser } from "@/lib/auth";
import { getOverview, getWaterSummary, JENIS_KARDIO, waterTarget } from "@/lib/data";
import { WARNA_SPORT } from "@/lib/constants";
import { formatDay } from "@/lib/dates";
import { q } from "@/lib/db";
import { masterContact, premiumStatus, waLink } from "@/lib/premium";
import { bmi, bmiCat, bmr } from "@/lib/calc";
import WaistChart, { batas, type WaistRow } from "@/components/WaistChart";

const KARDIO_WARNA = WARNA_SPORT;

function sapaan() {
  const jam = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()));
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 18) return "Selamat sore";
  return "Selamat malam";
}

function TodayTile({ href, icon: Icon, label, value, done, accent }: { href: string; icon: typeof Scale; label: string; value: string; done: boolean; accent: string }) {
  return (
    <Link href={href} className="group card press flex flex-col gap-2 p-3.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className={`flex size-9 items-center justify-center rounded-xl ${accent}`}>
          <Icon className="size-[18px]" strokeWidth={2.2} />
        </span>
        <span
          className={`flex size-5 items-center justify-center rounded-full text-[11px] font-bold ${done ? "bg-emerald-500 text-white" : "border-2 border-slate-200 text-transparent dark:border-white/15"}`}
          aria-label={done ? "sudah" : "belum"}
        >
          ✓
        </span>
      </div>
      <div>
        <div className="muted text-xs font-medium">{label}</div>
        <div className="truncate text-sm font-semibold">{value}</div>
      </div>
    </Link>
  );
}

function MiniStat({ icon: Icon, label, value, sub }: { icon: typeof Scale; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-slate-50/80 p-3 dark:bg-navy-950/60">
      <div className="muted flex items-center gap-1.5 text-[11px] font-medium">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className="mt-1 text-base font-bold tabular-nums">{value}</div>
      {sub && <div className="muted text-[11px]">{sub}</div>}
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ mulai?: string }> }) {
  const user = await requireUser();
  const welcome = (await searchParams).mulai === "1";
  const prem = premiumStatus(user);
  const [o, water, incoming, waistRows, master] = await Promise.all([
    getOverview(user.username, user.milestone_pct),
    getWaterSummary(user.username),
    getIncomingInvites(user.username),
    prem.premium ? Promise.resolve([] as WaistRow[]) : q<WaistRow>(`SELECT id, day, cm FROM waist_log WHERE username = $1 ORDER BY day DESC, id DESC LIMIT 12`, [user.username]),
    prem.premium && (prem.daysLeft == null || prem.daysLeft > 7) ? Promise.resolve(null) : masterContact(),
  ]);
  const waist = waistRows.map((w) => ({ ...w, cm: Number(w.cm) })).reverse();
  const t = o.todayLog;
  const latihanDone = o.cardioToday.length > 0 || !!t?.gym || !!t?.rest_day;
  const latihan = o.cardioToday.length
    ? o.cardioToday.map((c) => `${JENIS_KARDIO[c.kind] ?? c.kind} ${Math.round(c.duration_min)}m`).join(", ")
    : t?.gym
      ? "Gym"
      : t?.rest_day
        ? "Istirahat"
        : "Belum";
  const profilKurang = !user.height_cm || !user.birth_year || !user.sex;
  // Status defisit: BMR dari profil + berat terkini (rata-rata 7 hari).
  // Profil belum lengkap → pakai BMR hasil timbangan OKOK terakhir.
  const baseProfil = baseBurn(user, o.currentAvg ?? o.latest?.weight_kg ?? null, Number(o.today.slice(0, 4)));
  const okokBmr = [...o.comps].reverse().find((c) => c.bmr_kcal)?.bmr_kcal ?? null;
  const base = baseProfil ?? okokBmr ?? null; // = resting satu hari penuh
  const baseSource = baseProfil != null ? "profil" : okokBmr ? "okok" : null;
  const defWeek = o.days7.map((d) => dayDeficit(d.day, d.kcal, d.burned, base, user.kcal_target));
  const defToday = defWeek[defWeek.length - 1];
  const jamWib = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()));
  const deficitCard = (
    <DeficitCard
      today={defToday}
      week={defWeek}
      target={user.kcal_target}
      moveTarget={user.move_target_kcal}
      weight={o.currentAvg ?? o.latest?.weight_kg ?? null}
      hourWib={jamWib}
      profileComplete={base != null}
    />
  );
  const comp = o.latest;
  const otherKg = comp && comp.fat_kg != null && comp.smm_kg != null ? Math.max(0, comp.weight_kg - comp.fat_kg - comp.smm_kg) : null;
  const cardioRows = [...o.cardio30.entries()].sort((a, b) => b[1].kcal - a[1].kcal);
  const cardioMax = Math.max(1, ...cardioRows.map(([, v]) => v.kcal));

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Undangan gym buddy masuk */}
      {incoming.length > 0 && (
        <Link href="/berdua" className="page-enter -mb-1 flex items-center gap-3 rounded-2xl border border-brand/40 bg-brand/10 px-3 py-2.5 text-sm">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-mint text-xs font-bold text-white">{incoming[0].display_name[0]}</span>
          <span className="min-w-0 flex-1">
            <b>{incoming[0].display_name}</b> mengundang kamu jadi gym buddy
            {incoming.length > 1 && <span className="muted"> (+{incoming.length - 1} lagi)</span>}
          </span>
          <span className="shrink-0 rounded-lg bg-brand px-2.5 py-1 text-xs font-semibold text-white">Lihat</span>
        </Link>
      )}

      {/* Setelah isian awal: ringkasan angka hasil hitungan */}
      {welcome && (() => {
        const kg = o.currentAvg ?? o.series.at(-1)?.weight ?? null;
        if (!kg || !user.height_cm || !user.birth_year || (user.sex !== "L" && user.sex !== "P")) return null;
        const b = bmi(kg, user.height_cm);
        const cat = bmiCat(b);
        const base = bmr(kg, user.height_cm, Number(o.today.slice(0, 4)) - user.birth_year, user.sex);
        return (
          <section className="page-enter card space-y-3 border border-brand/30">
            <h2 className="text-lg font-bold">Siap, ini titik awalmu 🎯</h2>
            <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              {[
                { k: "BMI (Asia)", v: b.toLocaleString("id-ID", { maximumFractionDigits: 1 }), s: cat.label },
                { k: "Kalori istirahat (BMR)", v: `${Math.round(base).toLocaleString("id-ID")} kcal`, s: "rumus Mifflin-St Jeor" },
                { k: "Target makan", v: `${user.kcal_target.toLocaleString("id-ID")} kcal`, s: `protein ${user.protein_target} g/hari` },
                { k: "Target turun pertama", v: o.milestone ? `${fmt(o.milestone.target)} kg` : "–", s: `−${user.milestone_pct}% dari ${fmt(kg)} kg` },
              ].map((x) => (
                <div key={x.k} className="rounded-2xl bg-slate-50 p-2.5 dark:bg-white/5">
                  <dt className="muted text-xs">{x.k}</dt>
                  <dd className="font-bold tabular-nums">{x.v}</dd>
                  <dd className="muted text-[11px]">{x.s}</dd>
                </div>
              ))}
            </dl>
            <p className="muted text-xs">
              Mulai besok: timbang tiap pagi & catat makanan. Target bisa diubah di Profil atau dihitung ulang di Kalkulator.
            </p>
          </section>
        );
      })()}

      {/* Masa Premium: pengingat 7 hari sebelum habis, atau sudah habis */}
      {(prem.expired || (prem.daysLeft != null && prem.daysLeft <= 7)) && (
        <div className="page-enter -mb-1 flex items-center gap-3 rounded-2xl border border-amber-400/50 bg-amber-400/10 px-3 py-2.5 text-sm">
          <Crown className="size-5 shrink-0 text-amber-500" />
          <span className="min-w-0 flex-1">
            {prem.expired ? (
              <>
                <b>Masa Premium sudah habis.</b> Data lengkapmu tetap tersimpan.
              </>
            ) : (
              <>
                <b>Premium berakhir {prem.daysLeft === 0 ? "hari ini" : `${formatDay(prem.until!)} (${prem.daysLeft} hari lagi)`}.</b> Hubungi master untuk perpanjang.
              </>
            )}
          </span>
          {master?.wa ? (
            <a
              href={waLink(master.wa, `Halo, saya (${user.display_name}, @${user.username}) mau perpanjang Premium Gym Buddy.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-white"
            >
              Perpanjang
            </a>
          ) : (
            <Link href="/komposisi" className="shrink-0 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-white">
              Lihat
            </Link>
          )}
        </div>
      )}

      {/* Status defisit: 1 baris kecil, tap untuk detail */}
      <div className="page-enter -mb-1">{deficitCard}</div>

      {/* Hero */}
      <Reveal as="section" delay={0} className="hero">
        <div className="relative flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-white/60">{formatDay(o.today, true)}</p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight">
              {sapaan()}, {user.display_name}
            </h1>
            {o.milestone ? (
              <>
                <p className="mt-2 text-sm text-white/75">
                  {o.milestone.lost > 0 ? (
                    <>
                      Sudah turun <b className="text-mint">{fmt(o.milestone.lost)} kg</b>. Sisa {fmt(Math.max(0, o.milestone.current - o.milestone.target))} kg lagi ke {fmt(o.milestone.target)} kg.
                    </>
                  ) : (
                    <>Target pertama: {fmt(o.milestone.target)} kg. Ayo mulai!</>
                  )}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="chip bg-white/10 text-white">
                    <Scale className="size-3.5" /> {fmt(o.currentAvg)} kg rata-rata
                  </span>
                  {o.streak > 0 && (
                    <span className="chip bg-amber-400/20 text-amber-200">
                      <Flame className="size-3.5" /> {o.streak} hari timbang
                    </span>
                  )}
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-white/75">Catat berat badan pertama kamu, itu jadi titik awal. Timbangan biasa juga bisa.</p>
            )}
          </div>
          {o.milestone ? (
            <Ring pct={o.milestone.pct} label={`${Math.round(o.milestone.pct)}%`} sub={`milestone −${fmt(user.milestone_pct, 0)}%`} />
          ) : (
            <Link href="/input#berat" className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 rounded-full bg-white/10 text-xs font-semibold ring-1 ring-white/20">
              <Scale className="size-6" /> Mulai
            </Link>
          )}
        </div>
      </Reveal>

      {/* Gauge defisit kalori (ala "Stay Fit" Huawei) */}
      <Reveal delay={40}>
        <DeficitGauge
          resting={base != null ? Math.round(base * dayFractionWib()) : null}
          active={defToday.active ?? 0}
          burnTarget={base != null ? base + user.move_target_kcal : null}
          intake={defToday.intake}
          intakeTarget={user.kcal_target}
          goal={base != null ? Math.round(base + user.move_target_kcal - user.kcal_target) : null}
          baseSource={baseSource}
        />
      </Reveal>

      <Reveal delay={60}>
        <QuickActions premium={prem.premium} today={o.today} burned={t?.burned_kcal ?? null} water={{ ml: water.todayMl, target: waterTarget(user), glass: user.glass_ml, lastAt: water.lastAt }} />
      </Reveal>

      {(profilKurang || !o.milestone) && (
        <section className="card flex items-center gap-3 border-brand/30 bg-brand/5 dark:bg-brand/10">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
            <Zap className="size-5" />
          </span>
          <div className="flex-1 text-sm">
            <b>Lengkapi dulu ya:</b>{" "}
            {profilKurang && (
              <Link href="/profil" className="font-semibold text-brand underline">profil</Link>
            )}
            {profilKurang && !o.milestone && " dan "}
            {!o.milestone && (
              <Link href="/input#berat" className="font-semibold text-brand underline">berat badan pertama</Link>
            )}
          </div>
        </section>
      )}

      {/* Hari ini */}
      <Reveal as="section" delay={100}>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Hari ini</h2>
          <DayFlags gym={!!t?.gym} rest={!!t?.rest_day} />
        </div>
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          <TodayTile href="/input#berat" icon={Scale} label="Timbang pagi" value={t?.weight_kg != null ? `${fmt(t.weight_kg)} kg` : "Belum"} done={t?.weight_kg != null} accent="bg-brand/10 text-brand" />
          <TodayTile
            href="/makan"
            icon={Utensils}
            label="Kalori masuk"
            value={t?.kcal != null ? `${t.kcal.toLocaleString("id-ID")} / ${user.kcal_target.toLocaleString("id-ID")}` : "Belum"}
            done={t?.kcal != null}
            accent="bg-orange-500/10 text-orange-600 dark:text-orange-400"
          />
          <TodayTile
            href="#move"
            icon={Footprints}
            label="Aktivitas harian"
            value={t?.burned_kcal != null ? `${t.burned_kcal.toLocaleString("id-ID")} kcal` : t?.steps != null ? `${t.steps.toLocaleString("id-ID")} langkah` : "Belum"}
            done={t?.burned_kcal != null || t?.steps != null}
            accent="bg-mint/15 text-mint-dark dark:text-mint"
          />
          <TodayTile href="/aktivitas#catat" icon={Activity} label="Latihan" value={latihan} done={latihanDone} accent="bg-violet-500/10 text-violet-600 dark:text-violet-400" />
        </div>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {/* Tren berat */}
        <Reveal as="section" delay={0} className="card md:col-span-2">
          <div className="mb-1 flex items-end justify-between">
            <div>
              <h2 className="card-title">Tren berat</h2>
              <p className="text-3xl font-bold tracking-tight tabular-nums">
                {o.currentAvg != null ? <CountUp value={o.currentAvg} digits={1} /> : "–"}
                <span className="ml-1 text-sm font-medium text-slate-400">kg</span>
              </p>
            </div>
            {o.milestone && (
              <div className="w-40 text-right">
                <div className="muted mb-1 text-[11px]">
                  {fmt(o.milestone.start)} → {fmt(o.milestone.target)} kg
                </div>
                <ProgressBar pct={o.milestone.pct} />
              </div>
            )}
          </div>
          <WeightTrend series={o.series} today={o.today} target={o.milestone?.target} />
        </Reveal>

{prem.premium ? (
<>
        {/* Body comp */}
        <Reveal as="section" delay={0} className="card">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="card-title">
              <Link href="/komposisi" className="hover:underline">Komposisi tubuh ›</Link>
            </h2>
            {comp && (
              <span className="muted text-xs">
                {formatDay(comp.day)}
                {o.prev ? ` vs ${formatDay(o.prev.day)}` : ""}
              </span>
            )}
          </div>
          {comp ? (
            <div className="space-y-4">
              <MainStats comps={o.comps} latest={comp} prev={o.prev} />
              {otherKg != null && (
                <Donut
                  center={`${fmt(comp.weight_kg)}`}
                  sub="kg total"
                  parts={[
                    { label: "Lemak", value: comp.fat_kg!, color: "var(--series-2)" },
                    { label: "Otot rangka", value: comp.smm_kg!, color: "var(--series-3)" },
                    { label: "Lainnya (air, tulang, organ)", value: otherKg, color: "var(--chart-text)" },
                  ]}
                />
              )}
              {o.baseline && o.baseline.id !== comp.id && (
                <p className="muted text-xs">
                  Sejak awal ({formatDay(o.baseline.day)}): berat {signed(comp.weight_kg - o.baseline.weight_kg)} kg
                  {comp.fat_kg != null && o.baseline.fat_kg != null && ` · lemak ${signed(comp.fat_kg - o.baseline.fat_kg)} kg`}
                  {comp.smm_kg != null && o.baseline.smm_kg != null && ` · otot ${signed(comp.smm_kg - o.baseline.smm_kg)} kg`}
                </p>
              )}
            </div>
          ) : (
            <Link href="/komposisi" className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 p-4 text-sm dark:border-white/10">
              <Lock className="size-5 shrink-0 text-brand" />
              <span className="flex-1">
                <b>Belum ada data komposisi.</b> Upload screenshot timbangan OKOK untuk lihat lemak, otot, V-fat & metabolisme.
              </span>
              <ChevronRight className="muted size-4" />
            </Link>
          )}
        </Reveal>
</>
) : (
<>
        {/* Akun Free: Lingkar perut menggantikan Komposisi tubuh */}
        <Reveal as="section" delay={0} className="card">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="card-title">
              <Link href="/lingkar" className="hover:underline">Lingkar perut ›</Link>
            </h2>
            <Link href="/komposisi" className="chip gap-1 bg-amber-500/15 text-[11px] text-amber-700 dark:text-amber-300">
              <Crown className="size-3" /> Data lengkap: Premium
            </Link>
          </div>
          {waist.length ? (
            <div className="space-y-3">
              <p className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tabular-nums">{fmt(waist.at(-1)!.cm)}</span>
                <span className="muted text-sm">cm · {formatDay(waist.at(-1)!.day)}</span>
                {waist.length > 1 && (
                  <span className={`ml-auto text-sm font-semibold tabular-nums ${waist.at(-1)!.cm <= waist[0].cm ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                    {signed(waist.at(-1)!.cm - waist[0].cm, 1)} cm
                  </span>
                )}
              </p>
              <WaistChart rows={waist} limit={batas(user.sex)} />
            </div>
          ) : (
            <Link href="/lingkar" className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 p-4 text-sm dark:border-white/10">
              <Ruler className="size-5 shrink-0 text-brand" />
              <span className="flex-1">
                <b>Ukur lingkar perut seminggu sekali.</b> Turunnya lingkar perut = lemak perut berkurang, walau berat kadang naik-turun.
              </span>
              <ChevronRight className="muted size-4" />
            </Link>
          )}
        </Reveal>
</>
)}

        {/* Energi */}
        <Reveal as="section" delay={80} className="card">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="card-title">Energi 7 hari</h2>
            <span className="muted text-xs">kalori masuk terisi {o.week.kcalDays}/7</span>
          </div>
          <EnergyBars days={o.days7} target={user.kcal_target} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <MiniStat icon={Utensils} label="Rata-rata masuk" value={o.week.kcalAvg != null ? `${Math.round(o.week.kcalAvg).toLocaleString("id-ID")} kcal` : "–"} sub={o.week.proteinAvg != null ? `protein ${Math.round(o.week.proteinAvg)}/${user.protein_target} g` : `target protein ${user.protein_target} g`} />
            <MiniStat icon={Flame} label="Rata-rata aktif" value={o.week.burnedAvg != null ? `${Math.round(o.week.burnedAvg).toLocaleString("id-ID")} kcal` : "–"} sub="dari jam" />
            <MiniStat icon={Footprints} label="Langkah/hari" value={o.week.stepsAvg != null ? Math.round(o.week.stepsAvg).toLocaleString("id-ID") : "–"} />
            <MiniStat icon={Moon} label="Tidur/malam" value={o.week.sleepAvg != null ? `${fmt(o.week.sleepAvg)} jam` : "–"} />
          </div>
          <p className="muted mt-3 text-[11px]">Kalori olahraga tidak menambah jatah makan. Angka dari jam biasanya terlalu tinggi.</p>
        </Reveal>

        {/* Kardio */}
        <Reveal as="section" delay={0} className="card md:col-span-2">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="card-title">Olahraga 30 hari</h2>
            <span className="muted text-xs">
              {o.week.cardioCount} sesi minggu ini · gym {o.week.gymCount}x
            </span>
          </div>
          {cardioRows.length ? (
            <ul className="space-y-3">
              {cardioRows.map(([kind, v]) => (
                <li key={kind}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <span className="size-2.5 rounded-full" style={{ background: KARDIO_WARNA[kind] }} />
                      {JENIS_KARDIO[kind] ?? kind}
                      <span className="muted text-xs font-normal">{v.count}x · {Math.round(v.minutes)} mnt</span>
                    </span>
                    <span className="font-semibold tabular-nums">{v.kcal.toLocaleString("id-ID")} kcal</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                    <div className="bar-fill h-full rounded-full" style={{ width: `${(v.kcal / cardioMax) * 100}%`, background: KARDIO_WARNA[kind] }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted text-sm">Belum ada kardio 30 hari terakhir. Upload catatan olahraga dari Huawei atau catat manual.</p>
          )}
        </Reveal>
      </div>
    </div>
  );
}
