import { requireUser } from "@/lib/auth";
import { getWaterSummary, waterTarget } from "@/lib/data";
import WaterTracker from "./WaterTracker";

export const metadata = { title: "Minum" };

export default async function MinumPage() {
  const user = await requireUser();
  const w = await getWaterSummary(user.username);
  return (
    <div className="space-y-4 md:space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Minum air</h1>
        <p className="muted text-sm">Air cukup bikin kenyang lebih lama dan latihan lebih kuat.</p>
      </header>
      <WaterTracker
        entries={w.todayEntries.map((e) => ({ id: e.id, at: e.at, ml: e.ml }))}
        target={waterTarget(user)}
        glass={user.glass_ml}
        byDay={w.byDay}
        customTarget={user.water_target_ml != null}
      />
    </div>
  );
}
