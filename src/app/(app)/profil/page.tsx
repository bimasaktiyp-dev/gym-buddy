import Link from "next/link";
import { ChevronRight, Crown, KeyRound, LogOut, MessageCircle, Palette, Smartphone, Target, UserPlus } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import { Field } from "@/components/Fields";
import { ThemePicker } from "@/components/Theme";
import { logout } from "@/app/actions/auth";
import { saveProfile } from "@/app/actions/data";
import { isMaster, requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { suggestMoveTarget } from "@/lib/deficit";
import { formatDay } from "@/lib/dates";
import { masterContact, pendingRequest, premiumStatus } from "@/lib/premium";
import { saveMasterWa } from "@/app/actions/premium";
import RequestPremiumButton from "@/components/RequestPremiumButton";

export const metadata = { title: "Profil" };

export default async function ProfilPage() {
  const user = await requireUser();
  // Berat terbaru: timbang pagi (catatan harian) atau timbangan OKOK, mana yang paling baru
  const [last] = await q<{ weight_kg: number }>(
    `SELECT weight_kg FROM (
       SELECT day, weight_kg FROM daily_log WHERE username = $1 AND weight_kg IS NOT NULL
       UNION ALL SELECT day, weight_kg FROM body_comp WHERE username = $1
     ) w ORDER BY day DESC LIMIT 1`,
    [user.username],
  );
  const berat = last ? Number(last.weight_kg) : null;
  const [master, pending] = await Promise.all([masterContact(), pendingRequest(user.username)]);
  const saranMove = suggestMoveTarget(berat);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header className="hero flex items-center gap-4">
        <span className="relative flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-mint text-2xl font-bold">{user.display_name[0]}</span>
        <div className="relative">
          <h1 className="text-2xl font-bold">{user.display_name}</h1>
          <p className="text-sm text-white/60">@{user.username} · target {user.kcal_target.toLocaleString("id-ID")} kcal/hari</p>
        </div>
      </header>

      <section className="card">
        <h2 className="card-title mb-3">
          <Target className="size-4 text-brand" /> Data diri & target
        </h2>
        <ActionForm action={saveProfile} submitLabel="Simpan profil">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Jenis kelamin</span>
              <select name="sex" className="input" defaultValue={user.sex ?? ""}>
                <option value="">Pilih</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </label>
            <Field name="birth_year" label="Tahun lahir" defaultValue={user.birth_year} inputMode="numeric" step="1" />
            <Field name="height_cm" label="Tinggi" unit="cm" defaultValue={user.height_cm} />
            <Field name="milestone_pct" label="Milestone turun" unit="%" defaultValue={user.milestone_pct} required />
            <Field name="kcal_target" label="Target kalori" unit="kcal/hari" defaultValue={user.kcal_target} inputMode="numeric" step="1" required />
            <Field
              name="protein_target"
              label={user.protein_custom ? "Target protein" : "Target protein (otomatis)"}
              unit="g/hari"
              defaultValue={user.protein_target}
              inputMode="numeric"
              step="1"
              required
            />
            <Field name="move_target_kcal" label="Target kalori aktif (Move)" unit="kcal/hari" defaultValue={user.move_target_kcal} inputMode="numeric" step="1" required />
          </div>
          <p className="muted text-xs">
            Belum tahu target kalori? Hitung di{" "}
            <Link href="/kalkulator#kalori" className="font-semibold text-brand underline dark:text-[#6aa8ff]">Kalkulator → Kalori</Link>, lalu
            ketuk &quot;Pakai sebagai target&quot;. Samakan juga target di Huawei Health. Evaluasi lagi setelah 3–4 minggu dari tren berat.
          </p>
          <p className="muted text-xs">
            Target protein otomatis = 1,5 g × berat ideal (berat di BMI 22,9 untuk tinggi kamu), cukup untuk menjaga otot saat defisit. Ganti angkanya kalau mau
            atur sendiri.
          </p>
          {saranMove != null && (
            <p className="rounded-2xl bg-brand/10 p-3 text-xs leading-relaxed">
              <b>Saran target Move: {saranMove.toLocaleString("id-ID")} kcal/hari</b> untuk berat {berat?.toLocaleString("id-ID")} kg
              (≈ 60 menit gerak sedang). Makin berat badan, makin banyak kalori yang terbakar untuk gerakan yang sama, jadi saran ini ikut
              turun saat berat turun.
              {user.move_target_kcal !== saranMove && ` Target kamu sekarang ${user.move_target_kcal.toLocaleString("id-ID")}.`}
            </p>
          )}
        </ActionForm>
      </section>

      {/* Status akun */}
      {(() => {
        const st = premiumStatus(user);
        return (
          <section className="card space-y-3">
            <h2 className="card-title">
              <Crown className="size-4 text-amber-500" /> Status akun
              <span className={`chip ml-auto text-[11px] ${st.premium ? "bg-amber-400/15 text-amber-700 dark:text-amber-300" : "bg-slate-500/10 text-slate-500"}`}>
                {isMaster(user) ? "Master · Premium" : st.forever ? "Premium tanpa batas" : st.premium ? `Premium s/d ${formatDay(st.until!)} ${st.until!.slice(0, 4)}` : st.expired ? "Premium habis" : "Free"}
              </span>
            </h2>
            {isMaster(user) ? (
              <ActionForm action={saveMasterWa} submitLabel="Simpan nomor">
                <label className="block">
                  <span className="label flex items-center gap-1">
                    <MessageCircle className="size-3.5 text-emerald-600" /> Nomor WhatsApp master
                  </span>
                  <input name="master_wa" inputMode="tel" autoComplete="off" className="input" defaultValue={master.wa ? `+${master.wa}` : ""} placeholder="mis. 0812xxxxxxx" />
                </label>
                <p className="muted text-xs">
                  Dipakai tombol &quot;Hubungi master&quot; (pesan timbangan / minta & perpanjang Premium). Kosongkan kalau tidak mau ditampilkan.
                </p>
              </ActionForm>
            ) : st.premium ? (
              <p className="muted text-sm">Komposisi tubuh (OKOK), upload screenshot AI, dan saran menu terbuka.</p>
            ) : (
              <>
                <p className="muted text-sm">Akun Free: berat, BMI, kalori, makanan & rekap gizi, olahraga, gym, lingkar perut. Data lengkap (OKOK, upload AI, saran menu) khusus Premium.</p>
                <RequestPremiumButton pending={pending} />
              </>
            )}
          </section>
        );
      })()}

      <section className="card">
        <h2 className="card-title mb-3">
          <Palette className="size-4 text-brand" /> Tampilan
        </h2>
        <ThemePicker />
        <p className="muted mt-2 text-xs">Tersimpan di HP ini. &quot;Ikut HP&quot; mengikuti mode gelap/terang bawaan HP.</p>
      </section>

      <section className="card divide-y divide-slate-100 p-0 dark:divide-white/5">
        {isMaster(user) && (
          <Link href="/anggota" className="flex items-center gap-3 px-4 py-3.5 text-sm font-medium hover:bg-slate-50 dark:hover:bg-white/5">
            <UserPlus className="size-4 text-brand" />
            <span className="flex-1">
              Tambah anggota
              <span className="muted block text-xs font-normal">Buat akun baru, reset password, biaya AI</span>
            </span>
            <span className="chip bg-amber-400/15 px-1.5 py-0 text-[10px] text-amber-700 dark:text-amber-300">
              <Crown className="size-3" /> master
            </span>
            <ChevronRight className="size-4 text-slate-300" />
          </Link>
        )}
        <Link href="/ganti-password" className="flex items-center gap-3 px-4 py-3.5 text-sm font-medium hover:bg-slate-50 dark:hover:bg-white/5">
          <KeyRound className="size-4 text-slate-400" />
          <span className="flex-1">Ganti password</span>
          <ChevronRight className="size-4 text-slate-300" />
        </Link>
        <div className="flex items-start gap-3 px-4 py-3.5 text-sm">
          <Smartphone className="mt-0.5 size-4 text-slate-400" />
          <span className="flex-1">
            <span className="font-medium">Pasang di layar utama iPhone</span>
            <span className="muted block text-xs">Buka di Safari → tombol Share → &quot;Add to Home Screen&quot;. Gym Buddy terbuka layar penuh seperti aplikasi.</span>
          </span>
        </div>
        <form action={logout}>
          <button className="flex w-full items-center gap-3 px-4 py-3.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
            <LogOut className="size-4" /> Keluar
          </button>
        </form>
      </section>
    </div>
  );
}
