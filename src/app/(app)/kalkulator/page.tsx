import { CalcHeroArt } from "@/components/Illustrations";
import { requireUser } from "@/lib/auth";
import { getOverview, JENIS_KARDIO } from "@/lib/data";
import Calculator from "./Calculator";

export const metadata = { title: "Kalkulator" };

export default async function KalkulatorPage() {
  const user = await requireUser();
  const o = await getOverview(user.username, user.milestone_pct);
  const lastWeight = o.series.at(-1)?.weight ?? o.latest?.weight_kg ?? null;
  const age = user.birth_year ? Number(o.today.slice(0, 4)) - user.birth_year : null;
  const withHr = o.cardio.filter((c) => c.avg_hr != null).sort((a, b) => (a.day < b.day ? 1 : -1))[0];

  return (
    <div className="space-y-4 md:space-y-6">
      <section className="hero flex items-center gap-3">
        <div className="relative flex-1">
          <h1 className="text-2xl font-bold tracking-tight">Kalkulator sehat</h1>
          <p className="mt-1 text-sm text-white/70">BMI & berat ideal, kebutuhan kalori, dan zona detak jantung. Dihitung langsung di HP kamu.</p>
        </div>
        <div className="relative h-24 w-32 shrink-0">
          <CalcHeroArt />
        </div>
      </section>

      <Calculator
        weight={lastWeight}
        height={user.height_cm}
        sex={user.sex === "L" || user.sex === "P" ? user.sex : null}
        age={age}
        kcalTarget={user.kcal_target}
        moveTarget={user.move_target_kcal}
        series={o.series.map((p) => ({ day: p.day, avg7: p.avg7 }))}
        lastHr={withHr ? { avg: withHr.avg_hr!, kind: JENIS_KARDIO[withHr.kind] ?? withHr.kind, day: withHr.day } : null}
      />

      <section className="card text-xs">
        <h2 className="mb-1.5 text-sm font-semibold">Sumber rumus</h2>
        <ul className="muted space-y-1">
          <li>Klasifikasi BMI Asia-Pasifik: WHO Expert Consultation, The Lancet 2004.</li>
          <li>Berat badan ideal: rumus Broca dimodifikasi (Kemenkes RI).</li>
          <li>Kebutuhan kalori: Mifflin-St Jeor, Am J Clin Nutr 1990.</li>
          <li>Detak maksimal: Tanaka dkk., J Am Coll Cardiol 2001 (208 − 0,7 × umur).</li>
        </ul>
        <p className="muted mt-2">Hasil bersifat edukasi, bukan pengganti pemeriksaan dokter atau arahan pelatih.</p>
      </section>
    </div>
  );
}
