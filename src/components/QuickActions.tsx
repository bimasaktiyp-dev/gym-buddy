"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Activity, Camera, Droplets, Flame, Lock, Plus, Scale, Utensils, Zap } from "lucide-react";
import { addWater, saveActivity } from "@/app/actions/data";

type Water = { ml: number; target: number; glass: number; lastAt: string | null };

/** Baris minum di aksi cepat: progres + tombol +1 gelas + pengingat kalau lama belum minum. */
function WaterQuick({ w }: { w: Water }) {
  const [extra, setExtra] = useState(0);
  const [pop, setPop] = useState(0);
  const [lastLocal, setLastLocal] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [, start] = useTransition();
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const a = setTimeout(tick, 0);
    const b = setInterval(tick, 60_000);
    return () => {
      clearTimeout(a);
      clearInterval(b);
    };
  }, []);
  // Data server terbaru sudah memuat tambahan → nol-kan tambahan lokal
  useEffect(() => {
    const id = setTimeout(() => setExtra(0), 0);
    return () => clearTimeout(id);
  }, [w.ml]);

  const ml = w.ml + extra;
  const pct = Math.min(100, (ml / w.target) * 100);
  const lastMs = lastLocal ?? (w.lastAt ? Date.parse(w.lastAt) : null);
  const jamWib = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(now ?? 0));
  const awake = jamWib >= 7 && jamWib < 22;
  const lateMin = now != null && awake && ml < w.target ? (lastMs ? (now - lastMs) / 60000 : jamWib >= 9 ? 999 : 0) : 0;
  const remind = lateMin >= 150;

  function add() {
    setExtra((x) => x + w.glass);
    setPop((n) => n + 1);
    setLastLocal(Date.now());
    if (navigator.vibrate) navigator.vibrate(12);
    start(async () => {
      const r = await addWater(w.glass);
      if (r.error) setExtra((x) => x - w.glass);
    });
  }

  return (
    <div className={`mt-3 rounded-2xl p-3 transition-colors ${remind ? "bg-amber-50 ring-1 ring-amber-300/60 dark:bg-amber-500/10" : "bg-sky-50 dark:bg-sky-400/10"}`}>
      <div className="flex items-center gap-3">
        <Link href="/minum" className="relative flex size-11 shrink-0 items-end overflow-hidden rounded-xl bg-white dark:bg-navy-950" aria-label="Buka halaman minum">
          <span className="w-full bg-gradient-to-t from-brand to-sky-400 transition-[height] duration-700" style={{ height: `${pct}%` }} />
          <Droplets className="absolute inset-0 m-auto size-5 text-sky-600 mix-blend-multiply dark:text-white dark:mix-blend-normal" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold tabular-nums">
            {ml.toLocaleString("id-ID")} <span className="muted font-normal">/ {w.target.toLocaleString("id-ID")} ml</span>
          </div>
          <div className={`text-[11px] ${remind ? "font-semibold text-amber-700 dark:text-amber-300" : "muted"}`}>
            {remind ? (lastMs ? `Sudah ${Math.floor(lateMin / 60)} jam belum minum 💧` : "Belum minum hari ini 💧") : ml >= w.target ? "Target minum tercapai 🎉" : `${Math.round(pct)}% · sisa ${Math.ceil((w.target - ml) / w.glass)} gelas`}
          </div>
        </div>
        <button type="button" onClick={add} className="btn-primary press relative shrink-0 px-3 py-2.5 text-xs" key={pop} style={pop ? { animation: "gb-pop 0.3s ease" } : undefined}>
          <Plus className="size-4" strokeWidth={3} /> {w.glass} ml
          {pop > 0 && (
            <span className="pointer-events-none absolute left-1/2 top-0 text-base" style={{ animation: "gb-float-up 1s ease-out both" }}>
              💧
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

/** Aksi cepat di dashboard: isi kalori aktif hari ini dalam 1 langkah, plus pintasan. */
export default function QuickActions({ today, burned, water, premium = true }: { today: string; burned: number | null; water: Water; premium?: boolean }) {
  const [state, action, pending] = useActionState(saveActivity, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  const shortcuts = [
    { href: "/upload", icon: Camera, label: "Screenshot", tint: "bg-brand/10 text-brand" },
    { href: "/input#berat", icon: Scale, label: "Timbang", tint: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
    { href: "/makan", icon: Utensils, label: "Makan", tint: "bg-orange-500/10 text-orange-600 dark:text-orange-400" },
    { href: "/aktivitas#catat", icon: Activity, label: "Olahraga", tint: "bg-mint/15 text-mint-dark dark:text-mint" },
  ];

  return (
    <section className="card">
      <h2 className="card-title mb-3">
        <Zap className="size-4 text-amber-500" /> Aksi cepat
      </h2>
      <form ref={ref} action={action} id="move" className="flex scroll-mt-20 items-end gap-2">
        <input type="hidden" name="day" value={today} />
        <label className="min-w-0 flex-1">
          <span className="label flex items-center gap-1">
            <Flame className="size-3.5 text-orange-500" /> Kalori yang dibakar hari ini
          </span>
          <span className="relative block">
            <input
              name="burned_kcal"
              type="number"
              inputMode="numeric"
              min={0}
              max={10000}
              step="1"
              required
              placeholder={burned != null ? `${burned} (tersimpan)` : "angka Move, mis. 158"}
              className="input pr-12 tabular-nums"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">kcal</span>
          </span>
        </label>
        <button type="submit" disabled={pending} className="btn-primary shrink-0 px-4">
          {pending ? "..." : "Simpan"}
        </button>
      </form>
      {state.error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{state.error}</p>}
      {state.ok && <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">{state.ok}</p>}
      <p className="muted mt-1.5 text-[11px]">Walau tidak olahraga. Ambil angka &quot;Move&quot; di Huawei Health (kalori aktif).</p>

      <WaterQuick w={water} />

      <div className="mt-3 grid grid-cols-4 gap-2">
        {shortcuts.map((s) => (
          <Link key={s.href} href={s.href} className="press flex flex-col items-center gap-1.5 rounded-2xl border border-slate-100 p-2.5 text-center text-[11px] font-semibold transition hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/5">
            <span className={`relative flex size-9 items-center justify-center rounded-xl ${s.tint}`}>
              <s.icon className="size-[18px]" />
              {s.href === "/upload" && !premium && (
                <span className="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-amber-500">
                  <Lock className="size-2.5 text-white" />
                </span>
              )}
            </span>
            {s.label}
          </Link>
        ))}
      </div>
    </section>
  );
}
