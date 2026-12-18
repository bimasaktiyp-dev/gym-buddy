import { redirect } from "next/navigation";
import { Logo } from "@/components/Brand";
import ActionForm from "@/components/ActionForm";
import { Field } from "@/components/Fields";
import { logout } from "@/app/actions/auth";
import { saveOnboarding } from "@/app/actions/onboarding";
import { getCurrentUser } from "@/lib/auth";
import { ACTIVITY } from "@/lib/calc";
import { todayJakarta } from "@/lib/dates";

export const metadata = { title: "Mulai" };

/** Isian awal (sekali): cukup ini untuk BMI, kebutuhan kalori, target & milestone — tanpa timbangan OKOK. */
export default async function MulaiPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.must_change_password) redirect("/ganti-password");
  const age = user.birth_year ? Number(todayJakarta().slice(0, 4)) - user.birth_year : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-6">
        <Logo size={32} />
      </div>
      <h1 className="text-xl font-bold">Hai {user.display_name}, kenalan dulu</h1>
      <p className="muted mb-4 text-sm">
        Cukup 4 data ini. Dari sini dihitung BMI, kebutuhan kalori harian, target makan, dan target turun pertamamu. Bisa diubah kapan saja di Profil.
      </p>
      <div className="card">
        <ActionForm action={saveOnboarding} submitLabel="Hitung & mulai" pendingLabel="Menghitung...">
          <fieldset>
            <legend className="label">Jenis kelamin</legend>
            <div className="grid grid-cols-2 gap-2">
              {[
                { v: "L", t: "Laki-laki" },
                { v: "P", t: "Perempuan" },
              ].map((o) => (
                <label
                  key={o.v}
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded-2xl border border-slate-200 text-sm font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand/10 has-[:checked]:text-brand dark:border-white/10 dark:has-[:checked]:text-[#6aa8ff]"
                >
                  <input type="radio" name="sex" value={o.v} defaultChecked={user.sex === o.v} required className="sr-only" />
                  {o.t}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-3 gap-3">
            <Field name="age" label="Umur" unit="th" defaultValue={age} inputMode="numeric" step="1" required />
            <Field name="height_cm" label="Tinggi" unit="cm" defaultValue={user.height_cm} required />
            <Field name="weight" label="Berat" unit="kg" required />
          </div>
          <fieldset>
            <legend className="label">Seberapa aktif sehari-hari?</legend>
            <div className="space-y-1.5">
              {ACTIVITY.map((a, i) => (
                <label
                  key={a.label}
                  className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 px-3 py-2 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/10 dark:border-white/10"
                >
                  <input type="radio" name="act" value={i} defaultChecked={i === 1} className="accent-[var(--color-brand,#3b82f6)]" />
                  <span>
                    <b className="block">{a.label}</b>
                    <span className="muted text-xs">{a.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="muted text-xs">Berat ditimbang pagi setelah bangun, pakai timbangan biasa juga boleh. Timbangan OKOK hanya untuk data lengkap (Premium).</p>
        </ActionForm>
      </div>
      <form action={logout} className="mt-4 text-center">
        <button className="muted text-sm underline">Keluar</button>
      </form>
    </main>
  );
}
