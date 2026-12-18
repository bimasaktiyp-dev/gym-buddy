import { requireUser } from "@/lib/auth";
import { aiQuota } from "@/lib/buddy";
import { q } from "@/lib/db";
import { todayJakarta } from "@/lib/dates";
import { isPremium } from "@/lib/premium";
import PremiumLock, { OkokNote } from "@/components/PremiumLock";
import Uploader from "./Uploader";

export const metadata = { title: "Upload" };

export default async function UploadPage() {
  const user = await requireUser();
  if (!isPremium(user)) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-bold">Upload screenshot</h1>
          <p className="muted text-sm">Foto OKOK / Huawei Health dibaca otomatis oleh AI.</p>
        </header>
        <PremiumLock user={user} feature="Upload screenshot" />
        <p className="muted text-center text-sm">Akun Free tetap bisa isi semua angka manual di menu Catat, Makanan, dan Olahraga.</p>
      </div>
    );
  }
  const [[row], quota] = await Promise.all([
    q<{ n: number }>(`SELECT count(*)::int AS n FROM body_comp WHERE username = $1`, [user.username]),
    aiQuota(user),
  ]);
  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Upload screenshot</h1>
          <p className="muted text-sm">AI membaca angkanya, kamu cek, lalu simpan.</p>
        </div>
        {quota.limit != null && (
          <span className={`chip shrink-0 ${quota.left === 0 ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-brand/10 text-brand dark:text-[#6aa8ff]"}`}>
            Jatah AI: {quota.left}/{quota.limit} hari ini
          </span>
        )}
      </header>
      {quota.left === 0 && (
        <p className="rounded-2xl bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300">
          Jatah baca foto AI hari ini sudah habis. Besok terisi lagi, atau isi angkanya manual di menu Catat.
        </p>
      )}
      <OkokNote />
      <Uploader today={todayJakarta()} isFirst={Number(row?.n ?? 0) === 0} />
    </div>
  );
}
