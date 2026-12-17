import {
  Camera,
  Check,
  Coins,
  History,
  Lock,
  PencilLine,
  PersonStanding,
  TrendingDown,
} from "lucide-react";
import ActionForm from "@/components/ActionForm";
import DeleteButton from "@/components/DeleteButton";
import EditSheet from "@/components/EditSheet";
import { BodyCompFields, DayField } from "@/components/Fields";
import { MainStats, fmt, signed } from "@/components/Stats";
import { deleteBodyComp, saveBodyComp } from "@/app/actions/data";
import { requireUser } from "@/lib/auth";
import { aiQuota } from "@/lib/buddy";
import { getBodyComps } from "@/lib/data";
import { formatDay, todayJakarta } from "@/lib/dates";
import Uploader from "../upload/Uploader";
import AllMetrics from "./AllMetrics";

export const metadata = { title: "Komposisi tubuh" };

export default async function KomposisiPage() {
  const user = await requireUser();
  const today = todayJakarta();
  const [comps, quota] = await Promise.all([
    getBodyComps(user.username),
    aiQuota(user),
  ]);
  const first = comps[0] ?? null;
  const latest = comps[comps.length - 1] ?? null;
  const prev = comps.length > 1 ? comps[comps.length - 2] : null;
  const lastDays = latest
    ? Math.round((Date.parse(today) - Date.parse(latest.day)) / 86400000)
    : null;
  const terlaluSering = lastDays != null && lastDays < 6;
  const terbuka = comps.length > 0; // versi lengkap terbuka setelah data OKOK pertama

  const sejakAwal =
    first && latest && first.id !== latest.id
      ? [
          {
            label: "Berat",
            v: latest.weight_kg - first.weight_kg,
            unit: "kg",
            good: "down",
          },
          {
            label: "Lemak",
            v:
              latest.fat_kg != null && first.fat_kg != null
                ? latest.fat_kg - first.fat_kg
                : null,
            unit: "kg",
            good: "down",
          },
          {
            label: "Otot rangka",
            v:
              latest.smm_kg != null && first.smm_kg != null
                ? latest.smm_kg - first.smm_kg
                : null,
            unit: "kg",
            good: "keep",
          },
          {
            label: "V-fat",
            v:
              latest.vfat != null && first.vfat != null
                ? latest.vfat - first.vfat
                : null,
            unit: "",
            good: "down",
          },
        ]
      : null;

  return (
    <div className="space-y-4 md:space-y-6">
      <header className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Komposisi tubuh</h1>
          <p className="muted text-sm">
            Data timbangan OKOK: lemak, otot, air, V-fat, metabolisme.
          </p>
        </div>
        {quota.limit != null && (
          <span
            className={`chip shrink-0 ${quota.left === 0 ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-brand/10 text-brand dark:text-[#6aa8ff]"}`}
          >
            Jatah AI: {quota.left}/{quota.limit}
          </span>
        )}
      </header>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-6">
        {/* Angka terbaru */}
        <section className="card">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="card-title">
              <PersonStanding className="size-4 text-brand" /> Terbaru
            </h2>
            {latest && (
              <span className="muted text-xs">
                {formatDay(latest.day)}
                {prev ? ` vs ${formatDay(prev.day)}` : ""}
              </span>
            )}
          </div>
          {latest ? (
            <div className="space-y-4">
              <MainStats comps={comps} latest={latest} prev={prev} />
              <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                {[
                  { k: "Lemak", v: `${fmt(latest.fat_pct)}%` },
                  { k: "Air", v: `${fmt(latest.water_pct)}%` },
                  {
                    k: "Metabolisme",
                    v: latest.bmr_kcal
                      ? `${Math.round(latest.bmr_kcal).toLocaleString("id-ID")} kcal`
                      : "–",
                  },
                ].map((x) => (
                  <div
                    key={x.k}
                    className="rounded-2xl bg-slate-50 p-2 dark:bg-white/5"
                  >
                    <dt className="muted">{x.k}</dt>
                    <dd className="font-semibold tabular-nums">{x.v}</dd>
                  </div>
                ))}
              </dl>
              {sejakAwal && (
                <div>
                  <h3 className="muted mb-1.5 flex items-center gap-1 text-xs font-semibold">
                    <TrendingDown className="size-3.5" /> Sejak titik awal (
                    {formatDay(first!.day)})
                  </h3>
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm tabular-nums">
                    {sejakAwal.map((s) => {
                      const ok =
                        s.v == null
                          ? null
                          : s.good === "down"
                            ? s.v <= 0
                            : s.v >= -0.3;
                      return (
                        <li
                          key={s.label}
                          className="flex justify-between gap-2"
                        >
                          <span className="muted">{s.label}</span>
                          <b
                            className={
                              ok == null
                                ? ""
                                : ok
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-red-600 dark:text-red-400"
                            }
                          >
                            {s.v == null
                              ? "–"
                              : `${signed(s.v, s.unit ? 1 : 0)} ${s.unit}`}
                            {ok != null && (
                              <span className="sr-only">
                                {ok ? " (bagus)" : " (perhatian)"}
                              </span>
                            )}
                          </b>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="flex items-start gap-2">
                <Lock className="mt-0.5 size-4 shrink-0 text-brand" />
                <span>
                  <b>Versi lengkap belum terbuka.</b> Buka dengan melampirkan
                  screenshot timbangan <b>OKOK</b> pertama kamu.
                </span>
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  {
                    t: "Standar",
                    s: "tanpa OKOK",
                    on: true,
                    items: [
                      "Berat & tren",
                      "Kalori masuk & terbakar",
                      "Gauge defisit",
                      "Activity record",
                      "Minum, BMI, buddy",
                    ],
                  },
                  {
                    t: "Lengkap",
                    s: "pakai OKOK",
                    on: false,
                    items: [
                      "Semua fitur standar",
                      "Lemak (kg & %)",
                      "Otot rangka",
                      "V-fat, air",
                      "Metabolisme (BMR) asli",
                    ],
                  },
                ].map((v) => (
                  <div
                    key={v.t}
                    className={`rounded-2xl border p-2.5 ${v.on ? "border-slate-200 dark:border-white/10" : "border-brand/40 bg-brand/5"}`}
                  >
                    <div className="font-semibold">
                      {v.t} <span className="muted font-normal">· {v.s}</span>
                    </div>
                    <ul className="mt-1.5 space-y-1">
                      {v.items.map((i) => (
                        <li key={i} className="flex items-start gap-1">
                          <Check className="mt-px size-3 shrink-0 text-emerald-500" />{" "}
                          {i}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="muted text-xs">
                Tidak punya OKOK? Tidak apa-apa, aplikasi tetap jalan normal di
                versi standar: cukup catat berat badan (timbangan biasa) dan
                kalori di menu Catat.
              </p>
            </div>
          )}
        </section>

        {/* Tambah data */}
        <div className="space-y-4 md:space-y-6">
          <section className="card space-y-3">
            <h2 className="card-title">
              <Camera className="size-4 text-brand" />{" "}
              {terbuka ? "Upload screenshot OKOK" : "Buka versi lengkap"}
            </h2>
            <div className="flex gap-2.5 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
              <Coins className="mt-0.5 size-4 shrink-0" />
              <p>
                <b>Pakai AI, berbayar</b> (±Rp10 per foto, dipotong dari saldo
                Anthropic). Jangan terlalu sering: komposisi tubuh cukup{" "}
                <b>1× seminggu</b>, timbang pagi yang harian cukup isi berat di
                menu Catat. {terbuka ? "Kalau mau gratis, ketik manual saja di bawah." : "Setelah versi lengkap terbuka, data berikutnya juga bisa diketik manual (gratis)."}
                {terlaluSering && (
                  <>
                    {" "}
                    <b>
                      Data terakhir baru{" "}
                      {lastDays === 0 ? "hari ini" : `${lastDays} hari lalu`}
                    </b>
                    , belum perlu timbang komposisi lagi.
                  </>
                )}
              </p>
            </div>
            {quota.left === 0 ? (
              <p className="rounded-2xl bg-red-500/10 px-3 py-2.5 text-sm text-red-700 dark:text-red-300">
                Jatah baca foto AI hari ini sudah habis. Isi manual di bawah.
              </p>
            ) : (
              <Uploader
                today={today}
                isFirst={comps.length === 0}
                only="okok"
              />
            )}
          </section>

          {terbuka && (
            <section className="card">
              <details>
                <summary className="card-title cursor-pointer">
                  <PencilLine className="size-4 text-brand" /> Isi manual
                  (gratis)
                </summary>
                <div className="mt-3">
                  <ActionForm
                    action={saveBodyComp}
                    submitLabel="Simpan body comp"
                    resetOnSuccess
                  >
                    <DayField
                      defaultValue={today}
                      max={today}
                      label="Tanggal timbang"
                    />
                    <BodyCompFields />
                  </ActionForm>
                </div>
              </details>
            </section>
          )}
        </div>
      </div>

      {latest && <AllMetrics latest={latest} prev={prev} first={first} />}

      {/* Riwayat */}
      {comps.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-2">
            <History className="size-4 text-brand" /> Riwayat
          </h2>
          <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
            {[...comps].reverse().map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <span className="min-w-0">
                  <span className="font-semibold">
                    {formatDay(c.day, true)}
                  </span>
                  {c.id === first?.id && (
                    <span className="chip ml-2 bg-mint/15 px-2 py-0.5 text-[10px] text-mint-dark dark:text-mint">
                      titik awal
                    </span>
                  )}
                  <span className="muted block text-xs tabular-nums">
                    {fmt(c.weight_kg)} kg · lemak {fmt(c.fat_kg)} kg (
                    {fmt(c.fat_pct)}%) · otot {fmt(c.smm_kg)} · V-fat{" "}
                    {fmt(c.vfat, 0)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <EditSheet
                    title={`Ubah body comp ${formatDay(c.day)}`}
                    action={saveBodyComp}
                  >
                    <input type="hidden" name="id" value={c.id} />
                    <DayField
                      defaultValue={c.day}
                      max={today}
                      label="Tanggal timbang"
                    />
                    <BodyCompFields d={c} />
                  </EditSheet>
                  <DeleteButton
                    what="body comp ini"
                    onDelete={deleteBodyComp.bind(null, c.id)}
                  />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
