import Link from "next/link";
import { Camera } from "lucide-react";
import DeleteButton from "@/components/DeleteButton";
import { fmt } from "@/components/Stats";
import { deleteBodyComp, deleteCardio } from "@/app/actions/data";
import { requireUser } from "@/lib/auth";
import { getBodyComps, getCardio, getDailyLogs, JENIS_KARDIO } from "@/lib/data";
import { addDays, formatDay, todayJakarta } from "@/lib/dates";
import InputTabs from "./InputTabs";

export const metadata = { title: "Catat" };

export default async function InputPage() {
  const user = await requireUser();
  const today = todayJakarta();
  const [logs, cardio, comps] = await Promise.all([
    getDailyLogs(user.username),
    getCardio(user.username, addDays(today, -14)),
    getBodyComps(user.username),
  ]);
  const recentLogs = logs.filter((l) => l.day >= addDays(today, -6)).reverse();

  return (
    <div className="space-y-4 md:space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Catat data</h1>
          <p className="muted text-sm">Ketik manual, atau pakai screenshot biar lebih cepat.</p>
        </div>
        <Link href="/upload" className="btn-ghost px-3 py-2">
          <Camera className="size-4" /> Screenshot
        </Link>
      </header>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-6">
        <InputTabs today={today} />

        <div className="space-y-4 md:space-y-6">
          <section className="card">
            <h2 className="card-title mb-2">Riwayat 7 hari</h2>
            {recentLogs.length === 0 && <p className="muted text-sm">Belum ada catatan.</p>}
            <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
              {recentLogs.map((l) => {
                const bits = [
                  l.weight_kg != null && `${fmt(l.weight_kg)} kg`,
                  l.kcal != null && `${l.kcal.toLocaleString("id-ID")} kcal masuk`,
                  l.protein_g != null && `${l.protein_g} g protein`,
                  l.burned_kcal != null && `${l.burned_kcal.toLocaleString("id-ID")} kcal terbakar`,
                  l.steps != null && `${l.steps.toLocaleString("id-ID")} langkah`,
                  l.sleep_h != null && `tidur ${fmt(l.sleep_h)} j`,
                  l.resting_hr != null && `HR ${l.resting_hr}`,
                  l.gym && "gym",
                  l.rest_day && "istirahat",
                ].filter(Boolean);
                return (
                  <li key={l.day} className="py-2.5">
                    <div className="font-semibold">{formatDay(l.day, true)}</div>
                    <div className="muted text-xs leading-relaxed tabular-nums">{bits.join(" · ") || "–"}</div>
                    {l.note && <div className="mt-0.5 text-xs italic text-slate-500">“{l.note}”</div>}
                  </li>
                );
              })}
            </ul>
          </section>

          {cardio.length > 0 && (
            <section className="card">
              <h2 className="card-title mb-2">Kardio 14 hari terakhir</h2>
              <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
                {cardio.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                    <span>
                      <span className="font-semibold">{JENIS_KARDIO[c.kind] ?? c.kind}</span>
                      <span className="muted block text-xs">
                        {formatDay(c.day)}
                        {c.start_time ? ` ${c.start_time}` : ""} · {Math.round(c.duration_min)} mnt
                        {c.active_kcal != null ? ` · ${c.active_kcal.toLocaleString("id-ID")} kcal` : ""}
                      </span>
                    </span>
                    <DeleteButton what="catatan kardio ini" onDelete={deleteCardio.bind(null, c.id)} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {comps.length > 0 && (
            <section className="card">
              <h2 className="card-title mb-2">Riwayat body comp</h2>
              <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
                {[...comps].reverse().slice(0, 12).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                    <span>
                      <span className="font-semibold">{formatDay(c.day)}</span>
                      {c.id === comps[0].id && <span className="chip ml-2 bg-mint/15 px-2 py-0.5 text-[10px] text-mint-dark dark:text-mint">titik awal</span>}
                      <span className="muted block text-xs tabular-nums">
                        {fmt(c.weight_kg)} kg · lemak {fmt(c.fat_kg)} · otot {fmt(c.smm_kg)} · V-fat {fmt(c.vfat, 0)}
                      </span>
                    </span>
                    <DeleteButton what="body comp ini" onDelete={deleteBodyComp.bind(null, c.id)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
