import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Info,
  Lightbulb,
  Lock,
  Utensils,
} from "lucide-react";
import RequestPremiumButton from "@/components/RequestPremiumButton";
import { isPremium, pendingRequest } from "@/lib/premium";
import Rekap from "./Rekap";
import DeleteButton from "@/components/DeleteButton";
import { ProgressBar } from "@/components/Stats";
import { deleteFood } from "@/app/actions/food";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { addDays, formatDay, isValidDay, todayJakarta } from "@/lib/dates";
import { FOOD_BY_ID, foodEmoji, mealNow, MEALS } from "@/lib/foods";
import FoodBowl from "./FoodBowl";
import { saranHarian } from "@/lib/saran";
import FoodPicker, { type Fav } from "./FoodPicker";
import Saran from "./Saran";

export const metadata = { title: "Makanan" };

/** Warna & ikon tiap waktu makan, supaya batasnya jelas di daftar. */
const MEAL_THEME: Record<
  string,
  { icon: string; border: string; bg: string; text: string }
> = {
  sarapan: {
    icon: "🌅",
    border: "border-amber-400",
    bg: "bg-amber-50 dark:bg-amber-400/10",
    text: "text-amber-700 dark:text-amber-300",
  },
  siang: {
    icon: "☀️",
    border: "border-orange-500",
    bg: "bg-orange-50 dark:bg-orange-500/10",
    text: "text-orange-700 dark:text-orange-300",
  },
  malam: {
    icon: "🌙",
    border: "border-indigo-500",
    bg: "bg-indigo-50 dark:bg-indigo-500/10",
    text: "text-indigo-700 dark:text-indigo-300",
  },
  camilan: {
    icon: "🍪",
    border: "border-emerald-500",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
    text: "text-emerald-700 dark:text-emerald-300",
  },
};

type Row = {
  id: number;
  food_id: number | null;
  meal: string;
  name: string;
  qty: number;
  unit: string;
  grams: number | null;
  kcal: number;
  protein: number | null;
  fat: number | null;
  carb: number | null;
};
const nf = (n: number, d = 0) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: d });

export default async function MakanPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const user = await requireUser();
  const premium = isPremium(user);
  const today = todayJakarta();
  const sp = await searchParams;
  const day = sp.day && isValidDay(sp.day) && sp.day <= today ? sp.day : today;
  const [rows, freq, favRows, pending] = await Promise.all([
    q<Row>(
      `SELECT id, food_id, meal, name, qty, unit, grams, kcal, protein, fat, carb FROM food_log WHERE username = $1 AND day = $2 ORDER BY created_at, id`,
      [user.username, day],
    ),
    q<{ food_id: number }>(
      `SELECT food_id FROM food_log WHERE username = $1 AND food_id IS NOT NULL AND day >= $2
        GROUP BY food_id ORDER BY count(*) DESC, max(created_at) DESC LIMIT 6`,
      [user.username, addDays(today, -30)],
    ),
    q<Fav>(
      `SELECT id, food_id, name, qty, unit, kcal FROM food_fav WHERE username = $1 ORDER BY created_at DESC, id DESC LIMIT 20`,
      [user.username],
    ),
    premium ? false : pendingRequest(user.username),
  ]);
  const favs = favRows.map((f) => ({
    ...f,
    qty: Number(f.qty),
    kcal: f.kcal == null ? null : Number(f.kcal),
  }));
  const items = rows.map((r) => ({
    ...r,
    kcal: Number(r.kcal),
    qty: Number(r.qty),
    grams: r.grams == null ? null : Number(r.grams),
    protein: r.protein == null ? null : Number(r.protein),
    fat: r.fat == null ? null : Number(r.fat),
    carb: r.carb == null ? null : Number(r.carb),
    emoji: foodEmoji(r.name, r.food_id ? FOOD_BY_ID.get(r.food_id)?.c : null),
  }));
  const sum = (k: "kcal" | "protein" | "fat" | "carb") =>
    items.reduce((a, r) => a + (r[k] ?? 0), 0);
  const total = sum("kcal");
  const target = user.kcal_target;
  const sisa = target - total;
  const eatenByMeal: Record<string, number> = {};
  for (const r of items)
    eatenByMeal[r.meal] = (eatenByMeal[r.meal] ?? 0) + r.kcal;
  const satuan = (u: string | null) =>
    u && /^1 /.test(u) && !/porsi/i.test(u) ? u.slice(2) : "porsi";
  const saran = saranHarian(target, day, eatenByMeal).map((m) => ({
    ...m,
    options: m.options.map((o) => ({
      kcal: o.kcal,
      protein: o.protein,
      items: o.items.map((it) => ({
        id: it.food.id,
        name: it.food.n,
        qty: it.qty,
        unit: satuan(it.food.u),
        kcal: it.kcal,
      })),
    })),
  }));
  const qtyText = (r: (typeof items)[number]) =>
    r.unit === "porsi"
      ? `${nf(r.qty, 1)} porsi${r.grams ? ` (${nf(r.grams)} g)` : ""}`
      : `${nf(r.qty)} ${r.unit}`;

  return (
    <div className="space-y-4 md:space-y-6">
      <header className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Makanan</h1>
          <p className="muted text-sm">
            Catat yang dimakan, kalorinya otomatis dijumlah.
          </p>
        </div>
      </header>

      {/* Pilih tanggal */}
      <nav
        className="flex items-center justify-between rounded-2xl bg-white p-1 shadow-sm dark:bg-navy-900"
        aria-label="Tanggal"
      >
        <Link
          href={`/makan?day=${addDays(day, -1)}`}
          className="flex size-10 items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/5"
          aria-label="Hari sebelumnya"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <span className="text-sm font-semibold">
          {day === today
            ? "Hari ini"
            : day === addDays(today, -1)
              ? "Kemarin"
              : ""}{" "}
          <span className="muted font-normal">{formatDay(day, true)}</span>
        </span>
        {day < today ? (
          <Link
            href={
              day === addDays(today, -1)
                ? "/makan"
                : `/makan?day=${addDays(day, 1)}`
            }
            className="flex size-10 items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/5"
            aria-label="Hari berikutnya"
          >
            <ChevronRight className="size-5" />
          </Link>
        ) : (
          <span className="size-10" />
        )}
      </nav>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-6">
        <div className="min-w-0 space-y-4 md:space-y-6">
          {/* Total */}
          <section className="card space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 space-y-1.5">
                <p className="muted text-xs">Kalori masuk</p>
                <p className="text-3xl font-extrabold tabular-nums">
                  {nf(total)}
                </p>
                <p className="-mt-1 text-sm font-medium text-slate-400 tabular-nums">
                  / {nf(target)} kcal
                </p>
                <span
                  className={`chip text-xs ${sisa >= 0 ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : "bg-red-500/12 text-red-700 dark:text-red-300"}`}
                >
                  {sisa >= 0
                    ? `Sisa ${nf(sisa)} kcal`
                    : `Lebih ${nf(-sisa)} kcal`}
                </span>
                <p className="muted text-xs">
                  {items.length === 0
                    ? "Mangkoknya masih kosong 🍽️"
                    : sisa < 0
                      ? "Mangkoknya kepenuhan 😵"
                      : total / Math.max(1, target) >= 0.85
                        ? "Hampir penuh, udah pas 😌"
                        : `${items.length} makanan di mangkok`}
                </p>
              </div>
              <FoodBowl
                items={items.map((r) => ({
                  id: r.id,
                  emoji: r.emoji,
                  kcal: r.kcal,
                }))}
                total={total}
                target={target}
              />
            </div>
            <ProgressBar
              pct={Math.min(100, (total / Math.max(1, target)) * 100)}
              color={
                sisa >= 0
                  ? "from-mint to-emerald-500"
                  : "from-orange-400 to-red-500"
              }
            />
            {premium && items.length > 0 && (
              <p className="muted text-xs tabular-nums">
                Catatan gizi: protein {nf(sum("protein"))} g · lemak{" "}
                {nf(sum("fat"))} g · karbo {nf(sum("carb"))} g
              </p>
            )}
            <p className="muted flex gap-1.5 text-xs leading-relaxed">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Total ini otomatis jadi &quot;Kalori masuk&quot;{" "}
              {day === today ? "hari ini" : "tanggal ini"} di dashboard.{" "}
              {premium ? "Gizi lain cuma catatan." : ""}
            </p>
          </section>

          {/* Tambah */}
          <section className="card" id="tambah">
            <h2 className="card-title mb-3">
              <Utensils className="size-4 text-brand" /> Tambah makanan /
              minuman
            </h2>
            <FoodPicker
              key={day}
              day={day}
              defaultMeal={day === today ? mealNow() : "siang"}
              frequent={freq.map((f) => f.food_id)}
              favs={favs}
              premium={premium}
            />
          </section>
        </div>

        <div className="min-w-0 space-y-4 md:space-y-6">
          {/* Daftar per waktu makan */}
          <section className="card min-w-0">
            <h2 className="card-title mb-3">Yang dimakan</h2>
            <div className="space-y-3">
              {MEALS.map((m) => {
                const list = items.filter((r) => r.meal === m.key);
                const kcal = list.reduce((a, r) => a + r.kcal, 0);
                const t = MEAL_THEME[m.key];
                return (
                  <div
                    key={m.key}
                    className={`overflow-hidden rounded-2xl border-l-4 ${t.border} ${t.bg}`}
                  >
                    <div className="flex items-center gap-2 px-3 py-2">
                      <span aria-hidden className="text-lg leading-none">
                        {t.icon}
                      </span>
                      <h3 className={`text-sm font-bold ${t.text}`}>
                        {m.label}
                      </h3>
                      {list.length > 0 && (
                        <span className="muted text-xs">
                          {list.length} item
                        </span>
                      )}
                      <span
                        className={`ml-auto text-sm font-bold tabular-nums ${list.length ? "" : "muted font-normal"}`}
                      >
                        {list.length ? `${nf(kcal)} kcal` : "belum ada"}
                      </span>
                    </div>
                    {list.length > 0 && (
                      <ul className="mx-1.5 mb-1.5 divide-y divide-slate-100 rounded-xl bg-white px-2 text-sm dark:divide-white/5 dark:bg-navy-900">
                        {list.map((r, i) => (
                          <li
                            key={r.id}
                            className="food-in -mx-1 flex items-center justify-between gap-2 rounded-xl px-2 py-2"
                            style={
                              { "--d": `${i * 50}ms` } as React.CSSProperties
                            }
                          >
                            <span
                              aria-hidden
                              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-lg dark:bg-white/5"
                            >
                              {r.emoji}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{r.name}</span>
                              <span className="muted block text-xs tabular-nums">
                                {qtyText(r)}
                                {premium && r.protein != null
                                  ? ` · P ${nf(r.protein, 1)} g`
                                  : ""}
                                {premium && r.fat != null
                                  ? ` · L ${nf(r.fat, 1)} g`
                                  : ""}
                                {premium && r.carb != null
                                  ? ` · K ${nf(r.carb, 1)} g`
                                  : ""}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                              <b className="tabular-nums">{nf(r.kcal)}</b>
                              <DeleteButton
                                what={r.name}
                                onDelete={deleteFood.bind(null, r.id)}
                              />
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
          <Rekap
            username={user.username}
            end={day}
            proteinTarget={user.protein_target}
            kcalTarget={target}
            premium={premium}
          />
          {premium ? (
            <Saran meals={saran} day={day} target={target} />
          ) : (
            <section id="saran" className="card scroll-mt-20 space-y-3">
              <h2 className="card-title">
                <Lightbulb className="size-4 text-amber-500" /> Saran menu hari
                ini
                <span className="chip ml-auto gap-1 bg-amber-500/15 text-[11px] text-amber-700 dark:text-amber-300">
                  <Crown className="size-3" /> Premium
                </span>
              </h2>
              <p className="flex gap-2 text-sm">
                <Lock className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <span>
                  Paket sarapan, makan siang, makan malam &amp; buah yang pas
                  dengan sisa jatah kalorimu, tinggal ketuk &quot;Makan
                  ini&quot;. Khusus akun Premium.
                </span>
              </p>
              <RequestPremiumButton pending={pending} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
