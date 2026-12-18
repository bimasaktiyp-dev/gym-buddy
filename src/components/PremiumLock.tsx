import { Camera, Crown, Lightbulb, Lock, PersonStanding, Scale } from "lucide-react";
import type { User } from "@/lib/auth";
import { masterName, pendingRequest } from "@/lib/premium";
import RequestPremiumButton from "./RequestPremiumButton";

const FITUR = [
  { icon: PersonStanding, t: "Komposisi tubuh lengkap", d: "12 angka timbangan OKOK: lemak, otot, air, lemak visceral, metabolisme + status & perubahannya." },
  { icon: Camera, t: "Upload screenshot (AI)", d: "Foto OKOK / Huawei Health langsung dibaca otomatis, tidak perlu ketik." },
  { icon: Lightbulb, t: "Saran menu harian", d: "Paket sarapan, siang, malam & buah sesuai target kalori, tambah sekali ketuk." },
];

/** Catatan wajib soal timbangan OKOK (dipakai di layar gembok, Komposisi & Upload). */
export async function OkokNote({ compact = false }: { compact?: boolean }) {
  const master = await masterName();
  return (
    <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
      <p className="flex gap-2">
        <Scale className="mt-0.5 size-4 shrink-0" />
        <span>
          <b>Agar hasil bisa disinkronkan, wajib menggunakan aplikasi OKOK dan timbangan yang kompatibel dengan aplikasi tersebut.</b>
          {!compact && " "}
          {!compact && `Timbangan bisa didapatkan di ${master} (master), silakan hubungi master untuk pemesanan.`}
        </span>
      </p>
    </div>
  );
}

/** Layar gembok untuk member Free di fitur Premium. */
export default async function PremiumLock({ user, feature }: { user: User; feature: string }) {
  const pending = await pendingRequest(user.username);
  const expired = !!user.premium_until;
  return (
    <section className="card space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white">
          <Lock className="size-5" />
        </span>
        <div>
          <p className="chip mb-1 gap-1 bg-amber-500/15 text-[11px] text-amber-700 dark:text-amber-300">
            <Crown className="size-3" /> Premium
          </p>
          <h2 className="text-lg font-bold leading-tight">{feature} khusus akun Premium</h2>
          <p className="muted mt-0.5 text-sm">
            {expired ? "Masa Premium kamu sudah habis. Datamu tetap tersimpan dan muncul lagi begitu diperpanjang." : "Akunmu sekarang Free. Semua catatan dasar tetap bisa dipakai."}
          </p>
        </div>
      </div>
      <ul className="space-y-2.5">
        {FITUR.map((f) => (
          <li key={f.t} className="flex gap-3 text-sm">
            <f.icon className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              <b>{f.t}</b>
              <span className="muted block text-xs">{f.d}</span>
            </span>
          </li>
        ))}
      </ul>
      <OkokNote />
      <div className="flex flex-col gap-2 sm:flex-row">
        <RequestPremiumButton pending={pending} />
      </div>
    </section>
  );
}
