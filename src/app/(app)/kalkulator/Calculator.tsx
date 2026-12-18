"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Flame, HeartPulse, Scale, Target } from "lucide-react";
import { BodyFigure, HeartArt, PlateArt } from "@/components/Illustrations";
import { setKcalTarget } from "@/app/actions/data";
import { ACTIVITY, BMI_CATS, HR_ZONES, bmi, bmiCat, bmr, hrMax, idealWeight, weightAtBmi } from "@/lib/calc";

type Props = {
  weight: number | null;
  height: number | null;
  sex: "L" | "P" | null;
  age: number | null;
  kcalTarget: number;
  moveTarget: number;
  series: { day: string; avg7: number }[];
  lastHr: { avg: number; kind: string; day: string } | null;
};

const nf = (n: number, d = 1) => n.toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
const TABS = [
  { key: "bmi", label: "BMI", long: "BMI & berat ideal", icon: Scale },
  { key: "kalori", label: "Kalori", long: "Kebutuhan kalori", icon: Flame },
  { key: "jantung", label: "Jantung", long: "Zona detak jantung", icon: HeartPulse },
] as const;
type Tab = (typeof TABS)[number]["key"];

function NumInput({ label, unit, value, onChange, step = "0.1" }: { label: string; unit?: string; value: string; onChange: (v: string) => void; step?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <span className="relative block">
        <input className="input pr-12 tabular-nums" type="text" inputMode="decimal" data-step={step} value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ""))} />
        {unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">{unit}</span>}
      </span>
    </label>
  );
}

function SexToggle({ value, onChange }: { value: "L" | "P"; onChange: (v: "L" | "P") => void }) {
  return (
    <div>
      <span className="label">Jenis kelamin</span>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5">
        {(["L", "P"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onChange(s)}
            className={`rounded-lg py-2 text-sm font-semibold transition ${value === s ? "bg-white shadow-sm dark:bg-navy-700" : "text-slate-500"}`}
          >
            {s === "L" ? "Laki-laki" : "Perempuan"}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Meteran BMI setengah lingkaran ---------- */
const G_MIN = 15;
const G_MAX = 45;
function BmiGauge({ value }: { value: number }) {
  const R = 80;
  const cx = 100;
  const cy = 96;
  const ang = (v: number) => Math.PI * (1 - (Math.min(G_MAX, Math.max(G_MIN, v)) - G_MIN) / (G_MAX - G_MIN));
  // Dibulatkan supaya HTML server dan browser sama persis
  const pt = (v: number, r = R) => [+(cx + r * Math.cos(ang(v))).toFixed(2), +(cy - r * Math.sin(ang(v))).toFixed(2)];
  const arc = (a: number, b: number) => {
    const [x1, y1] = pt(a);
    const [x2, y2] = pt(b);
    return `M${x1.toFixed(1)},${y1.toFixed(1)} A${R},${R} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)}`;
  };
  const [nx, ny] = pt(value, R - 22);
  const cat = bmiCat(value);
  return (
    <svg viewBox="0 -8 200 124" className="mx-auto w-full max-w-[260px]" role="img" aria-label={`BMI ${nf(value)}, ${cat.label}`}>
      {BMI_CATS.map((c) => {
        const a = Math.max(G_MIN, c.min);
        const b = Math.min(G_MAX, c.max);
        return <path key={c.key} d={arc(a + 0.15, b - 0.15)} stroke={c.color} strokeWidth={16} fill="none" opacity={c.key === cat.key ? 1 : 0.35} />;
      })}
      {[18.5, 23, 25, 30].map((t) => {
        const [x, y] = pt(t, R + 15);
        return (
          <text key={t} x={x} y={y + 3} textAnchor="middle" fontSize={7.5} fill="var(--chart-text)">
            {nf(t, t % 1 ? 1 : 0)}
          </text>
        );
      })}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" className="transition-all duration-700" />
      <circle cx={cx} cy={cy} r={7} fill="currentColor" />
      <circle cx={cx} cy={cy} r={3} fill={cat.color} />
      {value > G_MAX && (
        <text x={pt(G_MAX)[0] - 4} y={cy + 14} textAnchor="end" fontSize={7.5} fill="var(--chart-text)">
          &gt;{G_MAX}
        </text>
      )}
    </svg>
  );
}

/* ---------- Grafik BMI dari waktu ke waktu (pita kategori) ---------- */
function BmiHistory({ series, height }: { series: { day: string; avg7: number }[]; height: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const pts = series.slice(-90).map((p) => ({ day: p.day, v: bmi(p.avg7, height) }));
  if (pts.length < 2) return <p className="muted py-6 text-center text-sm">Grafik muncul setelah ada minimal 2 hari timbangan.</p>;
  const W = 340;
  const H = 150;
  const P = { l: 30, r: 8, t: 8, b: 20 };
  const vs = pts.map((p) => p.v);
  const lo = Math.floor(Math.min(...vs) - 1.5);
  const hi = Math.ceil(Math.max(...vs) + 1.5);
  const x = (i: number) => P.l + (i / (pts.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const hp = hover != null ? pts[hover] : null;
  function onMove(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(pts.length - 1, Math.round(((sx - P.l) / (W - P.l - P.r)) * (pts.length - 1)))));
  }
  return (
    <div ref={ref} className="relative touch-pan-y select-none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label="Grafik BMI">
        {BMI_CATS.map((c) => {
          const a = Math.max(lo, c.min);
          const b = Math.min(hi, c.max);
          if (a >= b) return null;
          return (
            <g key={c.key}>
              <rect x={P.l} width={W - P.l - P.r} y={y(b)} height={y(a) - y(b)} fill={c.color} opacity={0.1} />
              <text x={W - P.r - 4} y={y(b) + 10} textAnchor="end" fontSize={8.5} fontWeight={600} fill="var(--chart-text)">
                {c.label}
              </text>
            </g>
          );
        })}
        {[lo, (lo + hi) / 2, hi].map((t) => (
          <text key={t} x={P.l - 5} y={y(t) + 3} textAnchor="end" fontSize={8.5} fill="var(--chart-text)">
            {nf(t, 0)}
          </text>
        ))}
        <path d={d} pathLength={1} className="draw" fill="none" stroke="var(--series-1)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {hp && hover != null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="var(--chart-text)" strokeDasharray="2 3" />
            <circle cx={x(hover)} cy={y(hp.v)} r={5} fill="var(--series-1)" stroke="white" strokeWidth={2} />
          </>
        )}
        <text x={P.l} y={H - 4} fontSize={8.5} fill="var(--chart-text)">{pts[0].day.slice(5).split("-").reverse().join("/")}</text>
        <text x={W - P.r} y={H - 4} textAnchor="end" fontSize={8.5} fill="var(--chart-text)">hari ini</text>
      </svg>
      {hp && hover != null && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-navy-850/95"
          style={{ left: `clamp(60px, ${((x(hover) / W) * 100).toFixed(1)}%, calc(100% - 60px))` }}
        >
          <div className="font-semibold">{hp.day.split("-").reverse().join("/")}</div>
          <div className="tabular-nums">
            BMI <b>{nf(hp.v)}</b> · {bmiCat(hp.v).label}
          </div>
        </div>
      )}
    </div>
  );
}

function Result({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="card p-3">
      <div className="muted text-[11px] font-medium">{label}</div>
      <div className={`mt-0.5 text-lg font-bold tabular-nums ${accent ?? ""}`}>{value}</div>
      {sub && <div className="muted text-[11px] leading-snug">{sub}</div>}
    </div>
  );
}

export default function Calculator(p: Props) {
  const [tab, setTab] = useState<Tab>("bmi");
  const [w, setW] = useState(p.weight != null ? String(p.weight) : "");
  const [h, setH] = useState(p.height != null ? String(p.height) : "");
  const [sex, setSex] = useState<"L" | "P">(p.sex ?? "L");
  const [age, setAge] = useState(p.age != null ? String(p.age) : "");
  // Default "Jarang gerak": olahraga dihitung terpisah lewat kalori aktif (Move), jadi tidak dobel.
  const [act, setAct] = useState(0);
  const [deficit, setDeficit] = useState(500);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();

  // Link langsung ke tab: /kalkulator#kalori
  useEffect(() => {
    const pick = () => {
      const t = window.location.hash.slice(1);
      if (TABS.some((x) => x.key === t)) setTab(t as Tab);
    };
    pick();
    window.addEventListener("hashchange", pick);
    return () => window.removeEventListener("hashchange", pick);
  }, []);

  const kg = Number(w.replace(",", "."));
  const cm = Number(h.replace(",", "."));
  const yrs = Number(age.replace(",", "."));
  const okBody = kg >= 20 && kg <= 350 && cm >= 100 && cm <= 230;
  const okAge = yrs >= 10 && yrs <= 100;

  const r = useMemo(() => {
    if (!okBody) return null;
    const b = bmi(kg, cm);
    const cat = bmiCat(b);
    const catIdx = BMI_CATS.indexOf(cat);
    const ideal = idealWeight(cm, sex);
    const lo = weightAtBmi(18.5, cm);
    const hi = weightAtBmi(22.9, cm);
    const next = catIdx > 1 ? BMI_CATS[catIdx - 1] : null; // kategori di bawahnya
    const toNext = next ? kg - weightAtBmi(next.max - 0.05, cm) : 0;
    return { b, cat, catIdx, ideal, lo, hi, next, toNext };
  }, [kg, cm, sex, okBody]);

  const energy = useMemo(() => {
    if (!okBody || !okAge) return null;
    const base = bmr(kg, cm, yrs, sex);
    const tdee = base * ACTIVITY[act].f;
    const floor = sex === "L" ? 1500 : 1200;
    const target = Math.max(floor, Math.round((tdee - deficit) / 10) * 10);
    const realDeficit = tdee - target;
    return { base, tdee, target, floor, perWeek: (realDeficit * 7) / 7700, clipped: tdee - deficit < floor };
  }, [kg, cm, yrs, sex, act, deficit, okBody, okAge]);

  const zones = okAge ? HR_ZONES.map((z) => ({ ...z, lo: Math.round(hrMax(yrs) * z.lo), hi: Math.round(hrMax(yrs) * z.hi) })) : null;
  const lastZone = zones && p.lastHr ? zones.find((z) => p.lastHr!.avg >= z.lo && p.lastHr!.avg < z.hi) ?? (p.lastHr.avg >= zones[4].hi ? zones[4] : null) : null;

  return (
    <div className="space-y-4">
      {/* Tab */}
      <div className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-1.5 shadow-sm dark:bg-navy-900" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
              history.replaceState(null, "", `#${t.key}`);
            }}
            className={`flex flex-1 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition ${
              tab === t.key ? "bg-gradient-to-r from-brand to-[#2a9bd8] text-white shadow-md shadow-brand/25" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
            }`}
          >
            <t.icon className="size-4" />
            <span className="md:hidden">{t.label}</span>
            <span className="hidden md:inline">{t.long}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,340px)_1fr] md:gap-6">
        {/* Input */}
        <section className="card h-fit space-y-3">
          <h2 className="card-title">Data kamu</h2>
          <p className="muted -mt-1 text-xs">Sudah diisi dari profil & timbangan terakhir. Boleh diubah untuk coba-coba.</p>
          <div className="grid grid-cols-2 gap-3">
            <NumInput label="Berat" unit="kg" value={w} onChange={setW} />
            <NumInput label="Tinggi" unit="cm" value={h} onChange={setH} />
            {tab !== "bmi" && <NumInput label="Umur" unit="tahun" value={age} onChange={setAge} step="1" />}
          </div>
          {tab !== "jantung" && <SexToggle value={sex} onChange={setSex} />}
          {tab === "kalori" && (
            <>
              <div>
                <span className="label">Aktivitas di luar olahraga terjadwal</span>
                <div className="space-y-1.5">
                  {ACTIVITY.map((a, i) => (
                    <button
                      key={a.f}
                      type="button"
                      onClick={() => setAct(i)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition ${
                        act === i ? "border-brand bg-brand/5 dark:bg-brand/10" : "border-slate-200 dark:border-white/10"
                      }`}
                    >
                      <span>
                        <span className="font-semibold">{a.label}</span>
                        <span className="muted block text-[11px]">{a.desc}</span>
                      </span>
                      <span className="muted text-xs tabular-nums">×{a.f.toLocaleString("id-ID")}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="label">Mau turun seberapa cepat?</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { d: 300, t: "Santai" },
                    { d: 500, t: "Standar" },
                    { d: 750, t: "Cepat" },
                  ].map((o) => (
                    <button
                      key={o.d}
                      type="button"
                      onClick={() => setDeficit(o.d)}
                      className={`rounded-xl border py-2 text-xs font-semibold transition ${deficit === o.d ? "border-brand bg-brand text-white" : "border-slate-200 dark:border-white/10"}`}
                    >
                      {o.t}
                      <span className="block text-[10px] font-normal opacity-75">−{o.d} kcal</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {!okBody && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">Isi berat (20–350 kg) dan tinggi (100–230 cm).</p>}
          {tab !== "bmi" && okBody && !okAge && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">Isi umur (10–100 tahun).</p>}
        </section>

        {/* Hasil */}
        <div className="space-y-4">
          {tab === "bmi" && r && (
            <>
              <section className="card">
                <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto]">
                  <div className="text-center sm:text-left">
                    <BmiGauge value={r.b} />
                    <div className="-mt-2 text-center">
                      <div className="text-4xl font-extrabold tracking-tight tabular-nums">{nf(r.b)}</div>
                      <span className="chip mt-1 text-white" style={{ background: r.cat.color }}>
                        {r.cat.label}
                      </span>
                      <p className="muted mx-auto mt-2 max-w-xs text-sm">{r.cat.note}</p>
                    </div>
                  </div>
                </div>
                {/* Figur tiap kategori */}
                <div className="mt-4 grid grid-cols-5 gap-1">
                  {BMI_CATS.map((c, i) => (
                    <div key={c.key} className={`flex flex-col items-center rounded-2xl py-2 transition ${i === r.catIdx ? "bg-slate-100 dark:bg-white/5" : ""}`}>
                      <div className="h-16 w-10">
                        <BodyFigure w={i} active={i === r.catIdx} color={c.color} />
                      </div>
                      <span className={`mt-1 text-center text-[10px] leading-tight ${i === r.catIdx ? "font-bold" : "muted"}`}>{c.label}</span>
                      <span className="muted text-[9px] tabular-nums">
                        {i === 0 ? "<18,5" : i === 4 ? "≥30" : `${nf(c.min, c.min % 1 ? 1 : 0)}–${nf(c.max - 0.1)}`}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <Result label="Berat ideal (Broca)" value={`${nf(r.ideal)} kg`} sub={sex === "L" ? "(TB−100) − 10%" : "(TB−100) − 15%"} />
                <Result label="Rentang sehat" value={`${nf(r.lo, 0)}–${nf(r.hi, 0)} kg`} sub="BMI 18,5–22,9" />
                <Result label="Selisih ke rentang sehat" value={kg > r.hi ? `${nf(kg - r.hi)} kg` : "Sudah masuk"} sub={kg > r.hi ? "perlu turun" : undefined} accent={kg > r.hi ? "text-orange-600 dark:text-orange-400" : "text-emerald-600"} />
                <Result
                  label={r.next ? `Ke kategori ${r.next.label}` : "Kategori berikutnya"}
                  value={r.next ? `${nf(Math.max(0, r.toNext))} kg lagi` : "–"}
                  sub={r.next ? `≈ ${Math.max(1, Math.ceil(r.toNext / 0.6))} minggu @0,6 kg/mgg` : undefined}
                  accent="text-brand"
                />
              </section>

              {p.height && (
                <section className="card">
                  <h2 className="card-title mb-1">BMI dari waktu ke waktu</h2>
                  <p className="muted mb-2 text-xs">Dari rata-rata berat 7 hari, tinggi {nf(p.height, 0)} cm.</p>
                  <BmiHistory series={p.series} height={p.height} />
                </section>
              )}
              <p className="muted px-1 text-[11px]">
                Catatan: BMI tidak membedakan otot dan lemak. Untuk progres, lihat juga lemak (kg) dan lemak visceral di dashboard.
              </p>
            </>
          )}

          {tab === "kalori" && energy && (
            <>
              <section className="hero">
                <div className="relative flex items-center gap-4">
                  <div className="flex-1">
                    <p className="text-xs font-medium text-white/60">Target makan per hari</p>
                    <p className="text-4xl font-extrabold tracking-tight tabular-nums">
                      {energy.target.toLocaleString("id-ID")}
                      <span className="ml-1 text-sm font-medium text-white/60">kcal</span>
                    </p>
                    <p className="mt-1 text-sm text-white/75">
                      Perkiraan turun <b className="text-mint">{nf(energy.perWeek)} kg/minggu</b>
                    </p>
                  </div>
                  <div className="h-20 w-24 shrink-0">
                    <PlateArt />
                  </div>
                </div>
                <div className="relative mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={pending || energy.target === p.kcalTarget}
                    onClick={() => start(async () => setMsg(await setKcalTarget(energy.target)))}
                    className="btn bg-white px-3 py-2 text-navy-900 disabled:opacity-60"
                  >
                    <Target className="size-4" />
                    {energy.target === p.kcalTarget ? "Sudah jadi target kamu" : pending ? "Menyimpan..." : "Pakai sebagai target"}
                  </button>
                  <span className="text-xs text-white/55">Target sekarang: {p.kcalTarget.toLocaleString("id-ID")} kcal</span>
                </div>
                {msg?.ok && <p className="relative mt-2 text-xs text-mint">{msg.ok}</p>}
                {msg?.error && <p className="relative mt-2 text-xs text-red-300">{msg.error}</p>}
              </section>

              {/* Batang: BMR → TDEE → target */}
              <section className="card space-y-3">
                <h2 className="card-title">Dari mana angkanya</h2>
                {[
                  { t: "BMR (energi saat istirahat)", v: energy.base, c: "var(--series-3)" },
                  { t: `Total harian (TDEE, ×${ACTIVITY[act].f.toLocaleString("id-ID")})`, v: energy.tdee, c: "var(--series-1)" },
                  { t: `Target makan (−${Math.round(energy.tdee - energy.target)})`, v: energy.target, c: "var(--series-4)" },
                ].map((row) => (
                  <div key={row.t}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{row.t}</span>
                      <b className="tabular-nums">{Math.round(row.v).toLocaleString("id-ID")}</b>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(row.v / energy.tdee) * 100}%`, background: row.c }} />
                    </div>
                  </div>
                ))}
                {energy.clipped && (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    Target ditahan di batas aman minimal {energy.floor.toLocaleString("id-ID")} kcal/hari.
                  </p>
                )}
                {(() => {
                  const gaugeGoal = Math.round(energy.base + p.moveTarget - energy.target);
                  return (
                    <p className={`rounded-xl px-3 py-2 text-xs ${gaugeGoal < 250 ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300" : "bg-slate-50 dark:bg-white/5"}`}>
                      Di gauge dashboard (cara Huawei): BMR {Math.round(energy.base).toLocaleString("id-ID")} + target Move{" "}
                      {p.moveTarget.toLocaleString("id-ID")} − target makan {energy.target.toLocaleString("id-ID")} ={" "}
                      <b>defisit rencana {gaugeGoal.toLocaleString("id-ID")} kcal</b>.
                      {gaugeGoal < 250 &&
                        " Terlalu kecil: tingkat aktivitas yang dipilih sudah menghitung olahraga. Pilih \"Jarang gerak\" atau naikkan target Move di Profil."}
                    </p>
                  );
                })()}
                <ul className="muted list-disc space-y-1 pl-4 text-xs">
                  <li>Olahraga (tenis, renang, treadmill) tidak menambah jatah makan. Anggap itu bonus percepatan.</li>
                  <li>Protein ±1,6 g per kg berat ideal ≈ {Math.round(idealWeight(cm, sex) * 1.6)} g/hari, biar otot tidak ikut hilang.</li>
                  <li>Evaluasi setelah 3–4 minggu dari tren berat di dashboard, lalu sesuaikan.</li>
                </ul>
              </section>
            </>
          )}

          {tab === "jantung" && zones && (
            <>
              <section className="hero">
                <div className="relative flex items-center gap-4">
                  <div className="flex-1">
                    <p className="text-xs font-medium text-white/60">Detak jantung maksimal</p>
                    <p className="text-4xl font-extrabold tracking-tight tabular-nums">
                      {Math.round(hrMax(yrs))}
                      <span className="ml-1 text-sm font-medium text-white/60">bpm</span>
                    </p>
                    <p className="mt-1 text-sm text-white/75">
                      Zona bakar lemak: <b className="text-mint">{zones[1].lo}–{zones[1].hi} bpm</b>
                    </p>
                  </div>
                  <div className="h-20 w-24 shrink-0">
                    <HeartArt />
                  </div>
                </div>
              </section>

              <section className="card space-y-2">
                <h2 className="card-title mb-1">5 zona latihan</h2>
                {zones.map((z) => {
                  const shade = ["#bfdbfe", "#60a5fa", "#2f80ed", "#1d4ed8", "#1e3a8a"][z.z - 1];
                  const isLast = lastZone?.z === z.z;
                  return (
                    <div key={z.z} className={`flex items-center gap-3 rounded-2xl p-2.5 ${z.z === 2 ? "bg-mint/10 ring-1 ring-mint/40" : ""}`}>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold" style={{ background: shade, color: z.z > 2 ? "white" : "#0b1a30" }}>
                        {z.z}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold">
                            {z.name}
                            {isLast && <span className="chip ml-1.5 bg-brand/10 px-1.5 py-0 text-[10px] text-brand">sesi terakhir</span>}
                          </span>
                          <span className="text-sm font-bold tabular-nums">
                            {z.lo}–{z.hi}
                          </span>
                        </div>
                        <div className="muted text-[11px] leading-snug">{z.desc}</div>
                      </div>
                    </div>
                  );
                })}
                {p.lastHr && (
                  <p className="muted pt-1 text-xs">
                    Rata-rata detak {p.lastHr.kind} terakhir ({p.lastHr.day.split("-").reverse().join("/")}): <b>{Math.round(p.lastHr.avg)} bpm</b>
                    {lastZone ? ` → zona ${lastZone.z} (${lastZone.name}).` : "."}
                  </p>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
