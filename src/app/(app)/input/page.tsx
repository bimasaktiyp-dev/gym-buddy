import Link from "next/link";
import { Camera } from "lucide-react";
import EditSheet from "@/components/EditSheet";
import { DailyFields } from "@/components/Fields";
import { fmt } from "@/components/Stats";
import { updateDailyLog } from "@/app/actions/data";
import { requireUser } from "@/lib/auth";
import { getDailyLogs } from "@/lib/data";
import { addDays, formatDay, todayJakarta } from "@/lib/dates";
import InputTabs from "./InputTabs";
import { isPremium } from "@/lib/premium";

export const metadata = { title: "Catat" };

export default async function InputPage() {
  const user = await requireUser();
  const today = todayJakarta();
  const logs = await getDailyLogs(user.username);
  const recentLogs = logs.filter((l) => l.day >= addDays(today, -13)).reverse();

  return (
    <div className="space-y-4 md:space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Catat data</h1>
          <p className="muted text-sm">Berat harian & total kalori. Ketik manual, atau pakai screenshot.</p>
        </div>
        <Link href="/upload" className="btn-ghost px-3 py-2">
          <Camera className="size-4" /> Screenshot
        </Link>
      </header>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-6">
        <InputTabs today={today} premium={isPremium(user)} />

        <div className="space-y-4 md:space-y-6">
          <section className="card">
            <h2 className="card-title mb-2">Riwayat 14 hari</h2>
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
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{formatDay(l.day, true)}</span>
                      <EditSheet title={`Ubah catatan ${formatDay(l.day, true)}`} action={updateDailyLog}>
                        <input type="hidden" name="day" value={l.day} />
                        <DailyFields d={l} />
                      </EditSheet>
                    </div>
                    <div className="muted text-xs leading-relaxed tabular-nums">{bits.join(" · ") || "–"}</div>
                    {l.note && <div className="mt-0.5 text-xs italic text-slate-500">“{l.note}”</div>}
                  </li>
                );
              })}
            </ul>
          </section>


        </div>
      </div>
    </div>
  );
}
