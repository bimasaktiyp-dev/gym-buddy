"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { Bell, CalendarPlus, CupSoda, GlassWater, Milk, Plus, Trash2, Undo2 } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import Sunflower from "@/components/Sunflower";
import { addWater, deleteWater, saveWaterSettings } from "@/app/actions/data";

type Entry = { id: number; at: string; ml: number };
type Props = {
  entries: Entry[];
  target: number;
  glass: number;
  byDay: { day: string; ml: number }[];
  customTarget: boolean;
};

const jam = (iso: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const nf = (n: number) => n.toLocaleString("id-ID");

/** Kalimat keadaan bunga. */
function stage(pct: number, done: boolean) {
  if (done) return "Mekar segar! Makasih udah disiram 🌻";
  if (pct === 0) return "Bunganya layu, haus banget. Siram yuk 🥀";
  if (pct < 35) return "Masih layu, butuh air lagi";
  if (pct < 70) return "Mulai segar, lanjut minum";
  return "Hampir mekar, dikit lagi!";
}

export default function WaterTracker({ entries, target, glass, byDay, customTarget }: Props) {
  const [list, addOptimistic] = useOptimistic(entries, (cur: Entry[], change: { add?: Entry; remove?: number }) =>
    change.add ? [...cur, change.add] : cur.filter((e) => e.id !== change.remove),
  );
  const [pending, start] = useTransition();
  const [size, setSize] = useState(glass);
  const [pops, setPops] = useState<{ k: number; ml: number }[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);

  // Waktu sekarang hanya di browser (hindari beda tampilan server vs HP)
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id0 = setTimeout(tick, 0);
    const id = setInterval(tick, 60_000);
    return () => {
      clearTimeout(id0);
      clearInterval(id);
    };
  }, []);

  const total = list.reduce((a, e) => a + e.ml, 0);
  const pct = Math.min(100, (total / target) * 100);
  const done = total >= target;
  const last = list.at(-1);
  const sinceMin = last && now ? Math.max(0, Math.round((now - Date.parse(last.at)) / 60000)) : null;

  function drink(ml: number) {
    setErr(null);
    const k = Date.now();
    setPops((p) => [...p, { k, ml }]);
    setTimeout(() => setPops((p) => p.filter((x) => x.k !== k)), 1300);
    if (navigator.vibrate) navigator.vibrate(12);
    start(async () => {
      addOptimistic({ add: { id: -k, at: new Date().toISOString(), ml } });
      const r = await addWater(ml);
      if (r.error) setErr(r.error);
    });
  }
  function remove(id: number) {
    start(async () => {
      addOptimistic({ remove: id });
      await deleteWater(id);
    });
  }

  const sizes = [
    { ml: glass, label: "Gelas", icon: GlassWater },
    { ml: 330, label: "Kaleng", icon: CupSoda },
    { ml: 600, label: "Botol", icon: Milk },
  ].filter((s, i, a) => a.findIndex((x) => x.ml === s.ml) === i);

  const maxDay = Math.max(target, ...byDay.map((d) => d.ml)) * 1.1;
  const glasses = Math.round(total / glass);
  const glassesTarget = Math.ceil(target / glass);

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,380px)_1fr] md:gap-6">
      {/* ---------- Wadah air ---------- */}
      <section className="card flex flex-col items-center gap-4 pb-5">
        {/* Bunga matahari: layu → mekar mengikuti air yang diminum */}
        <div className="relative mt-1 w-full max-w-[300px] overflow-hidden rounded-[32px] bg-gradient-to-b from-sky-100 via-sky-50 to-amber-50/60 px-3 pt-3 dark:from-[#0d2547] dark:via-navy-850 dark:to-navy-900">
          <div className="absolute right-3 top-3 z-10 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-white/10 dark:text-emerald-300">
            🚩 {nf(target)} ml
          </div>
          <div className="mx-auto h-[300px] w-[240px]">
            <Sunflower progress={total / target} watering={pops.length > 0} />
          </div>
          {/* "+250 ml" melayang */}
          {pops.map((p) => (
            <span key={`t${p.k}`} className="pointer-events-none absolute left-1/2 top-1/3 z-[2] -translate-x-1/2 text-lg font-extrabold text-brand drop-shadow" style={{ animation: "gb-float-up 1.2s ease-out both" }}>
              +{p.ml} ml
            </span>
          ))}
        </div>

        <div className="-mt-1 w-full max-w-[300px] text-center">
          <p className="text-sm font-semibold">{stage(pct, done)}</p>
          <div className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">
            {nf(total)} <span className="text-base font-semibold text-slate-400">ml</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-500 transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
          <p className="muted mt-1.5 text-xs">
            {Math.round(pct)}% · {glasses} dari {glassesTarget} gelas
            {!done && ` · sisa ${nf(Math.max(0, target - total))} ml`}
          </p>
          {done && <p className="mt-2 inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">Target tercapai! Bunganya mekar 🌻</p>}
        </div>

        {/* Pilih ukuran */}
        <div className="grid w-full max-w-[300px] grid-cols-3 gap-2">
          {sizes.map((s) => (
            <button
              key={s.ml}
              type="button"
              onClick={() => setSize(s.ml)}
              className={`press flex flex-col items-center gap-0.5 rounded-2xl border py-2 text-xs font-semibold transition ${
                size === s.ml ? "border-brand bg-brand/10 text-brand dark:text-[#6aa8ff]" : "border-slate-200 text-slate-500 dark:border-white/10"
              }`}
            >
              <s.icon className="size-5" />
              {s.ml} ml
              <span className="text-[10px] font-normal opacity-70">{s.label}</span>
            </button>
          ))}
        </div>

        <button type="button" onClick={() => drink(size)} className="btn-primary press w-full max-w-[300px] py-3.5 text-base" style={pops.length ? { animation: "gb-pop 0.3s ease" } : undefined}>
          <Plus className="size-5" strokeWidth={3} /> MINUM {size} ml
        </button>
        {err && <p className="text-xs text-red-600">{err}</p>}
        {last && (
          <button type="button" disabled={pending || last.id < 0} onClick={() => remove(last.id)} className="muted -mt-1 inline-flex min-h-9 items-center gap-1 px-2 text-xs underline disabled:opacity-40">
            <Undo2 className="size-3.5" /> Batalkan yang terakhir ({last.ml} ml)
          </button>
        )}
      </section>

      <div className="space-y-4">
        {/* Pengingat */}
        <section className={`card ${sinceMin != null && sinceMin >= 150 && !done ? "border-amber-400/50 bg-amber-50 dark:bg-amber-500/10" : ""}`}>
          <h2 className="card-title mb-1">
            <Bell className="size-4 text-amber-500" /> Pengingat
          </h2>
          <p className="text-sm">
            {now == null
              ? " "
              : !last
                ? "Belum minum hari ini. Mulai dengan 1 gelas sekarang ya."
                : done
                  ? "Target hari ini sudah tercapai. Mantap!"
                  : sinceMin! >= 150
                    ? `Sudah ${Math.floor(sinceMin! / 60)} jam ${sinceMin! % 60} menit belum minum. Yuk minum dulu!`
                    : `Terakhir minum jam ${jam(last.at)} (${sinceMin! < 60 ? `${sinceMin} menit` : `${Math.floor(sinceMin! / 60)} jam`} lalu). Sisa ${nf(Math.max(0, target - total))} ml.`}
          </p>
          <ReminderPicker />
        </section>

        {/* Riwayat 7 hari */}
        <section className="card">
          <h2 className="card-title mb-3">7 hari terakhir</h2>
          <div className="flex h-36 items-end gap-2">
            {byDay.map((d, i) => {
              const isToday = i === byDay.length - 1;
              const ml = isToday ? total : d.ml;
              const hit = ml >= target;
              return (
                <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="muted text-[10px] tabular-nums">{ml ? (ml / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) : ""}</span>
                  <div
                    className={`bar-grow w-full max-w-8 rounded-t-lg rounded-b-sm ${hit ? "bg-gradient-to-t from-brand to-sky-400" : "bg-sky-300/60 dark:bg-sky-400/30"}`}
                    style={{ height: `${(ml / maxDay) * 100}%`, minHeight: ml ? 4 : 0, "--d": `${i * 60}ms` } as React.CSSProperties}
                    title={`${nf(ml)} ml`}
                  />
                  <span className={`text-[10px] ${isToday ? "font-bold" : "muted"}`}>{isToday ? "Hari ini" : HARI[new Date(`${d.day}T00:00:00Z`).getUTCDay()]}</span>
                </div>
              );
            })}
          </div>
          <p className="muted mt-2 text-[11px]">Satuan liter. Batang biru penuh = target {nf(target)} ml tercapai.</p>
        </section>

        {/* Catatan hari ini */}
        {list.length > 0 && (
          <section className="card">
            <h2 className="card-title mb-2">Hari ini</h2>
            <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
              {[...list].reverse().map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2">
                  <span className="inline-flex items-center gap-2">
                    <GlassWater className="size-4 text-sky-500" />
                    <b className="tabular-nums">{e.ml} ml</b>
                    <span className="muted text-xs">{jam(e.at)}</span>
                  </span>
                  <button type="button" disabled={e.id < 0} onClick={() => remove(e.id)} aria-label="Hapus" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-30 dark:hover:bg-white/5">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Pengaturan */}
        <section className="card">
          <h2 className="card-title mb-2">Target & ukuran gelas</h2>
          <ActionForm action={saveWaterSettings} submitLabel="Simpan">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="label">Target harian (ml)</span>
                <input name="water_target_ml" type="number" inputMode="numeric" step="50" defaultValue={target} className="input" required />
              </label>
              <label className="block">
                <span className="label">1 gelas = (ml)</span>
                <input name="glass_ml" type="number" inputMode="numeric" step="10" defaultValue={glass} className="input" required />
              </label>
            </div>
            {!customTarget && (
              <p className="muted text-xs">Target awal: 3.000 ml (laki-laki) atau 2.200 ml (perempuan) dari minuman. Tambah ±500 ml di hari main tenis atau olahraga lama.</p>
            )}
          </ActionForm>
        </section>
      </div>
    </div>
  );
}

/** Pasang pengingat berulang di Kalender HP (bekerja walau aplikasi tertutup). */
function ReminderPicker() {
  const [from, setFrom] = useState(8);
  const [to, setTo] = useState(20);
  const [every, setEvery] = useState(2);
  const times: string[] = [];
  for (let h = from; h <= to; h += every) times.push(`${String(h).padStart(2, "0")}.00`);
  const sel = "input py-2"; // teks 16px: di iPhone, <16px bikin layar auto-zoom saat diketuk
  return (
    <div className="mt-3 rounded-2xl bg-slate-50 p-3 dark:bg-navy-950/60">
      <p className="text-xs font-semibold">Pengingat di Kalender HP</p>
      <p className="muted mb-2 text-[11px]">Notifikasi muncul walau Gym Buddy tidak dibuka. Cukup pasang sekali.</p>
      <div className="grid grid-cols-3 gap-2">
        <label>
          <span className="label">Mulai</span>
          <select className={sel} value={from} onChange={(e) => setFrom(Number(e.target.value))}>
            {[5, 6, 7, 8, 9, 10].map((h) => (
              <option key={h} value={h}>{String(h).padStart(2, "0")}.00</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Sampai</span>
          <select className={sel} value={to} onChange={(e) => setTo(Number(e.target.value))}>
            {[17, 18, 19, 20, 21, 22].map((h) => (
              <option key={h} value={h}>{h}.00</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Tiap</span>
          <select className={sel} value={every} onChange={(e) => setEvery(Number(e.target.value))}>
            {[1, 2, 3].map((h) => (
              <option key={h} value={h}>{h} jam</option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted mt-2 text-[11px]">Jam: {times.join(", ")}</p>
      <a href={`/api/pengingat-minum?mulai=${from}&sampai=${to}&tiap=${every}`} className="btn-ghost press mt-2 w-full py-2.5">
        <CalendarPlus className="size-4" /> Pasang {times.length} pengingat
      </a>
    </div>
  );
}
