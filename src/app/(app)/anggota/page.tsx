import { BellRing, Bot, Camera, CircleCheck, Crown, Hourglass, KeyRound, Trash2, UserPlus, Users } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import { addMember, deleteMember, resetMemberPassword, setAiLimit } from "@/app/actions/buddy";
import { requireMaster } from "@/lib/auth";
import { getAiUsage } from "@/lib/buddy";
import { q } from "@/lib/db";
import { PRIMARY_MODEL } from "@/lib/extract";
import { EST_TOKENS, USD_IDR_DEFAULT, costUsd, priceOf } from "@/lib/pricing";
import BudgetSim from "./BudgetSim";
import PremiumButtons from "./PremiumButtons";
import { addDays, formatDay, todayJakarta } from "@/lib/dates";
import { premiumStatus } from "@/lib/premium";

export const metadata = { title: "Anggota" };

type Member = { username: string; display_name: string; role: string; must_change_password: boolean; buddies: number; ai_daily_limit: number | null; ai_today: number; okok: boolean; premium_until: string | null; req_at: string | null };

export default async function AnggotaPage({ searchParams }: { searchParams: Promise<{ dihapus?: string }> }) {
  const { dihapus } = await searchParams;
  const me = await requireMaster();
  const [members, usage] = await Promise.all([
    q<Member>(
      `SELECT u.username, u.display_name, u.role, u.must_change_password,
              (SELECT count(*)::int FROM buddy_link b WHERE b.status = 'accepted' AND (b.from_user = u.username OR b.to_user = u.username)) AS buddies,
              u.ai_daily_limit, u.premium_until,
              (SELECT min(r.created_at)::text FROM premium_request r WHERE r.username = u.username AND r.status = 'pending') AS req_at,
              EXISTS (SELECT 1 FROM body_comp c WHERE c.username = u.username) AS okok,
              (SELECT count(*)::int FROM ai_usage a WHERE a.username = u.username
                 AND a.at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta')) AS ai_today
         FROM users u ORDER BY u.created_at, u.username`,
    ),
    getAiUsage(),
  ]);
  const rate = Number(process.env.USD_IDR) || USD_IDR_DEFAULT;
  const rp = (usd: number) => `Rp${Math.round(usd * rate).toLocaleString("id-ID")}`;
  const totalPhotos = usage.reduce((a, u) => a + u.photos, 0);
  const avgIn = totalPhotos ? Math.round(usage.reduce((a, u) => a + u.input, 0) / totalPhotos) : EST_TOKENS.input;
  const avgOut = totalPhotos ? Math.round(usage.reduce((a, u) => a + u.output, 0) / totalPhotos) : EST_TOKENS.output;
  const months = [...new Set(usage.map((u) => u.month))];
  const currentModel = PRIMARY_MODEL;
  const today = todayJakarta();
  const withStatus = members.map((m) => ({ ...m, st: premiumStatus(m, today) }));
  const requests = withStatus.filter((m) => m.req_at && !m.st.premium);
  const expiring = withStatus.filter((m) => (m.st.daysLeft != null && m.st.daysLeft <= 7) || (m.st.expired && m.premium_until! >= addDays(today, -30)));
  const nPremium = withStatus.filter((m) => m.st.premium).length;
  const untilText = (d: string) => {
    const [y] = d.split("-");
    return `${formatDay(d)} ${y}`;
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 md:space-y-6">
      <header className="hero flex items-center gap-4">
        <span className="relative flex size-14 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300">
          <Crown className="size-7" />
        </span>
        <div className="relative">
          <h1 className="text-2xl font-bold">Kelola anggota</h1>
          <p className="text-sm text-white/65">
            Khusus master · {members.length} akun · {nPremium} Premium
          </p>
        </div>
      </header>

      {dihapus && (
        <p role="status" className="page-enter flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-3 py-2.5 text-sm">
          <CircleCheck className="size-4 shrink-0 text-emerald-500" />
          <span>
            Akun <b>{dihapus.slice(0, 80)}</b> dan semua datanya sudah dihapus.
          </span>
        </p>
      )}

      {requests.length > 0 && (
        <section className="card border border-amber-400/50">
          <h2 className="card-title mb-2">
            <BellRing className="size-4 text-amber-500" /> Permintaan Premium
            <span className="ml-1 rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{requests.length}</span>
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-white/5">
            {requests.map((m) => (
              <li key={m.username} className="space-y-2 py-3">
                <p className="text-sm">
                  <b>{m.display_name}</b> <span className="muted">@{m.username}</span>
                  <span className="muted block text-xs">minta {formatDay(m.req_at!.slice(0, 10))}{m.st.expired ? " · Premium sebelumnya sudah habis" : ""}</span>
                </p>
                <PremiumButtons username={m.username} name={m.display_name} mode="request" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {expiring.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-2">
            <Hourglass className="size-4 text-amber-500" /> Akan habis / baru habis
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-white/5">
            {expiring.map((m) => (
              <li key={m.username} className="space-y-2 py-3">
                <p className="text-sm">
                  <b>{m.display_name}</b>{" "}
                  <span className={m.st.expired ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-300"}>
                    {m.st.expired ? `habis ${untilText(m.premium_until!)}` : m.st.daysLeft === 0 ? "habis hari ini" : `habis ${untilText(m.premium_until!)} (${m.st.daysLeft} hari lagi)`}
                  </span>
                </p>
                <PremiumButtons username={m.username} name={m.display_name} mode="manage" isPremium={m.st.premium} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="card-title mb-3">
          <UserPlus className="size-4 text-brand" /> Tambah anggota
        </h2>
        <ActionForm action={addMember} submitLabel="Buat akun" resetOnSuccess>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Username (untuk login)</span>
              <input name="username" className="input" autoCapitalize="none" autoComplete="off" placeholder="mis. andi" required pattern="[a-zA-Z][a-zA-Z0-9_]{2,19}" />
            </label>
            <label className="block">
              <span className="label">Nama tampilan</span>
              <input name="display_name" className="input" placeholder="mis. Andi" required maxLength={30} />
            </label>
            <label className="block">
              <span className="label">Password awal</span>
              <input name="password" type="text" className="input" autoComplete="off" minLength={8} required placeholder="min. 8 karakter" />
            </label>
            <label className="block">
              <span className="label">Jenis kelamin</span>
              <select name="sex" className="input" defaultValue="">
                <option value="">Nanti diisi sendiri</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </label>
            <label className="col-span-2 block">
              <span className="label">Jenis akun</span>
              <select name="premium" className="input" defaultValue="free">
                <option value="free">Free (berat, kalori, olahraga, gym, lingkar, rekap gizi)</option>
                <option value="1">Premium 1 bulan</option>
                <option value="3">Premium 3 bulan</option>
                <option value="6">Premium 6 bulan</option>
                <option value="12">Premium 12 bulan</option>
                <option value="forever">Premium tanpa batas</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="invite" defaultChecked className="size-4 accent-[#2f80ed]" />
            Sekalian kirim undangan gym buddy dari {me.display_name}
          </label>
          <p className="muted text-xs">Anggota baru wajib ganti password saat login pertama. Undangan buddy tetap harus dia setujui.</p>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="card-title mb-2">
          <Users className="size-4 text-brand" /> Daftar akun
        </h2>
        <ul className="divide-y divide-slate-100 dark:divide-white/5">
          {withStatus.map((m) => (
            <li key={m.username} className="py-3">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-mint text-sm font-bold text-white">{m.display_name[0]}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                    {m.display_name}
                    {m.role === "master" && <span className="chip bg-amber-400/15 px-1.5 py-0 text-[10px] text-amber-700 dark:text-amber-300"><Crown className="size-3" /> master</span>}
                    {m.must_change_password && <span className="chip bg-slate-500/10 px-1.5 py-0 text-[10px] text-slate-500">belum login</span>}
                    <span
                      className={`chip px-1.5 py-0 text-[10px] ${m.st.premium ? "bg-amber-400/15 text-amber-700 dark:text-amber-300" : m.st.expired ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-slate-500/10 text-slate-500"}`}
                    >
                      {m.role === "master" ? "Premium" : m.st.forever ? "Premium ∞" : m.st.premium ? `Premium s/d ${untilText(m.premium_until!)}` : m.st.expired ? "Premium habis" : "Free"}
                    </span>
                    {m.okok && <span className="chip bg-mint/15 px-1.5 py-0 text-[10px] text-mint-dark dark:text-mint">ada data OKOK</span>}
                    {m.req_at && !m.st.premium && <span className="chip bg-red-500/10 px-1.5 py-0 text-[10px] text-red-600 dark:text-red-400">minta Premium</span>}
                  </div>
                  <div className="muted text-xs">
                    @{m.username} · {m.buddies} gym buddy · <Camera className="inline size-3" /> {m.ai_today}
                    {m.role === "master" || m.ai_daily_limit == null ? " foto hari ini (tanpa batas)" : `/${m.ai_daily_limit} foto hari ini`}
                  </div>
                </div>
              </div>
              {m.username !== me.username && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 pl-12">
                <details className="group w-full">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-amber-700 underline dark:text-amber-300 [&::-webkit-details-marker]:hidden">
                    <Crown className="size-3.5" /> Atur Premium
                  </summary>
                  <div className="mt-2">
                    <PremiumButtons username={m.username} name={m.display_name} mode="manage" isPremium={m.st.premium} />
                  </div>
                </details>
                <details className="group">
                  <summary className="muted inline-flex cursor-pointer list-none items-center gap-1 text-xs underline [&::-webkit-details-marker]:hidden">
                    <Camera className="size-3.5" /> Batas foto AI
                  </summary>
                  <ActionForm action={setAiLimit} submitLabel="Simpan" className="mt-2 flex items-start gap-2 [&>button]:w-auto [&>button]:py-2.5">
                    <input type="hidden" name="username" value={m.username} />
                    <input name="limit" type="number" min={0} max={50} defaultValue={m.ai_daily_limit ?? ""} className="input w-24 py-2" placeholder="∞" aria-label={`Batas foto AI per hari untuk ${m.display_name}`} />
                    <span className="muted self-center text-xs">/hari</span>
                  </ActionForm>
                </details>
                <details className="group">
                  <summary className="muted inline-flex cursor-pointer list-none items-center gap-1 text-xs underline [&::-webkit-details-marker]:hidden">
                    <KeyRound className="size-3.5" /> Reset password
                  </summary>
                  <ActionForm action={resetMemberPassword} submitLabel="Reset" className="mt-2 flex items-start gap-2 [&>button]:w-auto [&>button]:py-2.5">
                    <input type="hidden" name="username" value={m.username} />
                    <input name="password" type="text" className="input flex-1 py-2" placeholder="password sementara" minLength={8} required autoComplete="off" aria-label={`Password sementara untuk ${m.display_name}`} />
                  </ActionForm>
                </details>
                {m.role !== "master" && (
                  <details className="group w-full">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs text-red-600 underline dark:text-red-400 [&::-webkit-details-marker]:hidden">
                      <Trash2 className="size-3.5" /> Hapus member
                    </summary>
                    <div className="mt-2 space-y-2 rounded-2xl border border-red-300/60 bg-red-500/5 p-3 dark:border-red-500/30">
                      <p className="text-xs text-red-700 dark:text-red-300">
                        Akun <b>{m.display_name}</b> dan <b>semua datanya</b> (berat, makanan, olahraga, gym, lingkar, komposisi, buddy) dihapus permanen dan
                        tidak bisa dikembalikan. Catatan biaya AI tetap disimpan.
                      </p>
                      <ActionForm action={deleteMember} submitLabel="Hapus permanen" className="space-y-2 [&>button]:bg-none [&>button]:bg-red-600 [&>button]:py-2.5">
                        <input type="hidden" name="username" value={m.username} />
                        <input
                          name="konfirmasi"
                          className="input py-2"
                          placeholder={`ketik ${m.username}`}
                          autoCapitalize="none"
                          autoComplete="off"
                          required
                          aria-label={`Ketik ${m.username} untuk konfirmasi hapus`}
                        />
                      </ActionForm>
                    </div>
                  </details>
                )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="card-title mb-1">
          <Bot className="size-4 text-brand" /> Biaya AI baca foto
        </h2>
        <p className="muted mb-3 text-xs">Dicatat dari pemakaian nyata setiap kali foto dibaca AI (mulai sekarang).</p>
        {months.length > 0 ? (
          <div className="mb-4 space-y-3">
            {months.slice(0, 3).map((mo) => {
              const rows = usage.filter((u) => u.month === mo);
              const total = rows.reduce((a, u) => a + costUsd(u.model, u.input, u.output), 0);
              return (
                <div key={mo} className="rounded-2xl bg-slate-50 p-3 dark:bg-navy-950/60">
                  <div className="flex items-baseline justify-between">
                    <b className="text-sm">{mo}</b>
                    <b className="tabular-nums">{rp(total)}</b>
                  </div>
                  <ul className="muted mt-1 space-y-0.5 text-xs">
                    {rows.map((u) => (
                      <li key={u.username + u.model} className="flex justify-between tabular-nums">
                        <span>@{u.username} · {u.photos} foto · {priceOf(u.model).name.replace("Claude ", "")}</span>
                        <span>{rp(costUsd(u.model, u.input, u.output))}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mb-4 rounded-2xl bg-slate-50 p-3 text-xs dark:bg-navy-950/60">Belum ada foto yang tercatat. Angka simulasi di bawah memakai perkiraan dulu.</p>
        )}
        <h3 className="mb-2 text-sm font-semibold">Simulasi budget</h3>
        <BudgetSim avgInput={avgIn} avgOutput={avgOut} measured={totalPhotos} rate={rate} currentModel={currentModel} people={members.length} />
      </section>
    </div>
  );
}
