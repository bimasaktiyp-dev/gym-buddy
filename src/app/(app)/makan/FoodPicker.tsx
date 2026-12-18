"use client";

import {
  useActionState,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import type { FormState } from "@/app/actions/auth";
import {
  ChevronLeft,
  Minus,
  PenLine,
  Plus,
  Search,
  Star,
  X,
} from "lucide-react";
import Collapsible from "@/components/Collapsible";
import { addFav, addFood, addFromFav, deleteFav } from "@/app/actions/food";
import {
  FOOD_BY_ID,
  FOODS,
  foodEmoji,
  KATEGORI,
  kategoriEmoji,
  MEALS,
  nutrition,
  porsiText,
  searchFoods,
  sumberText,
  type Food,
  type Meal,
} from "@/lib/foods";

const nf = (n: number, d = 0) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: d });
const parse = (s: string) => Number(s.replace(",", "."));

function MealPicker({
  meal,
  setMeal,
}: {
  meal: Meal;
  setMeal: (m: Meal) => void;
}) {
  return (
    <fieldset>
      <legend className="label">Masuk ke waktu makan</legend>
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-white/5">
        {MEALS.map((m) => (
          <button
            key={m.key}
            type="button"
            aria-pressed={meal === m.key}
            onClick={() => setMeal(m.key)}
            className={`min-h-10 rounded-xl px-1 text-xs font-semibold leading-tight transition ${meal === m.key ? "bg-white text-slate-900 shadow-sm dark:bg-navy-700 dark:text-white" : "text-slate-500"}`}
          >
            {m.short}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Row({ f, onPick }: { f: Food; onPick: (f: Food) => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(f)}
        className="group flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-slate-50 active:scale-[0.98] dark:hover:bg-white/5"
      >
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-lg transition group-hover:scale-110 group-hover:-rotate-6 dark:bg-white/5"
        >
          {foodEmoji(f.n, f.c)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{f.n}</span>
          <span className="muted block truncate text-xs">{porsiText(f)}</span>
        </span>
        <span className="shrink-0 text-sm font-semibold tabular-nums">
          {nf(f.k)} <span className="muted text-xs font-normal">kcal</span>
        </span>
        <Plus className="size-4 shrink-0 text-brand" />
      </button>
    </li>
  );
}

export type Fav = {
  id: number;
  food_id: number | null;
  name: string;
  qty: number;
  unit: string;
  kcal: number | null;
};

/** Cari makanan dari database → atur jumlah (porsi / gram) → tambah. Waktu makan dipilih sekali di atas. */
export default function FoodPicker({
  day,
  defaultMeal,
  frequent,
  favs,
  premium = true,
}: {
  day: string;
  defaultMeal: Meal;
  frequent: number[];
  favs: Fav[];
  premium?: boolean;
}) {
  const [meal, setMeal] = useState<Meal>(defaultMeal);
  return (
    <div className="space-y-4">
      <MealPicker meal={meal} setMeal={setMeal} />
      <PickerBody
        day={day}
        meal={meal}
        frequent={frequent}
        favs={favs}
        premium={premium}
      />
    </div>
  );
}

const favKcal = (f: Fav) => {
  const food = f.food_id ? FOOD_BY_ID.get(f.food_id) : null;
  return food
    ? nutrition(food, f.qty, f.unit === "porsi" ? "porsi" : "g").kcal
    : (f.kcal ?? 0);
};
const favQty = (f: Fav) => {
  const food = f.food_id ? FOOD_BY_ID.get(f.food_id) : null;
  if (!food) return "1 porsi";
  return f.unit === "porsi"
    ? `${nf(f.qty, 1)} porsi`
    : `${nf(f.qty)} ${food.ml ? "ml" : "g"}`;
};

function PickerBody({
  day,
  meal,
  frequent,
  favs,
  premium,
}: {
  day: string;
  meal: Meal;
  frequent: number[];
  favs: Fav[];
  premium: boolean;
}) {
  const [favPending, startFav] = useTransition();
  const [favMsg, setFavMsg] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [food, setFood] = useState<Food | null>(null);
  const [manual, setManual] = useState(false);
  // Setelah berhasil ditambah: kembali ke pencarian (waktu makan tetap)
  const [state, action, pending] = useActionState(
    async (prev: FormState, fd: FormData) => {
      const r = await addFood(prev, fd);
      if (r.ok) {
        setFood(null);
        setManual(false);
        setQuery("");
      }
      return r;
    },
    {},
  );
  const [unit, setUnit] = useState<"porsi" | "g">("porsi");
  const [qty, setQty] = useState("1");
  const searchRef = useRef<HTMLInputElement>(null);

  const results = useMemo(
    () =>
      query.trim()
        ? searchFoods(query)
        : cat
          ? FOODS.filter((f) => f.c === cat)
          : [],
    [query, cat],
  );
  const freq = frequent
    .map((id) => FOOD_BY_ID.get(id))
    .filter((f): f is Food => !!f);
  const pick = (f: Food) => {
    setFavMsg(null);
    setFood(f);
    setUnit("porsi");
    setQty("1");
  };
  const q = parse(qty);
  const valid = Number.isFinite(q) && q > 0;
  const n = food && valid ? nutrition(food, q, unit) : null;
  const step = (d: number) => {
    const cur = valid ? q : 0;
    const s = unit === "porsi" ? 0.5 : 10;
    setQty(
      String(Math.max(s, Math.round((cur + d * s) * 10) / 10)).replace(
        ".",
        ",",
      ),
    );
  };
  const switchUnit = (u: "porsi" | "g") => {
    if (!food || u === unit) return;
    setUnit(u);
    setQty(
      u === "g"
        ? String(Math.round((valid ? q : 1) * food.g))
        : String(Math.round(((valid ? q : food.g) / food.g) * 10) / 10).replace(
            ".",
            ",",
          ),
    );
  };
  const msg = (
    <>
      {state.error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {state.error}
        </p>
      )}
      {state.ok && !food && !manual && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          {state.ok}
        </p>
      )}
    </>
  );

  // Langkah 2a: atur jumlah makanan dari database
  if (food) {
    const satuan = food.ml ? "ml" : "g";
    return (
      <form action={action} className="space-y-3">
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="meal" value={meal} />
        <input type="hidden" name="food_id" value={food.id} />
        <input type="hidden" name="unit" value={unit} />
        <button
          type="button"
          onClick={() => setFood(null)}
          className="muted -ml-1 inline-flex min-h-8 items-center gap-1 text-sm"
        >
          <ChevronLeft className="size-4" /> Ganti makanan
        </button>
        <div>
          <h3 className="text-lg font-bold leading-tight">{food.n}</h3>
          <p className="muted text-xs">
            {food.c} · {porsiText(food)} = {nf(food.k)} kcal · sumber{" "}
            {sumberText(food.s)}
          </p>
        </div>
        <div
          className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-white/5"
          role="group"
          aria-label="Satuan"
        >
          {(["porsi", "g"] as const).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={unit === u}
              onClick={() => switchUnit(u)}
              className={`min-h-9 rounded-xl text-sm font-semibold ${unit === u ? "bg-white shadow-sm dark:bg-navy-700" : "text-slate-500"}`}
            >
              {u === "porsi"
                ? "Porsi"
                : food.ml
                  ? "Mililiter (ml)"
                  : "Gram (g)"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => step(-1)}
            className="btn-ghost size-11 shrink-0 p-0"
            aria-label="Kurangi"
          >
            <Minus className="size-5" />
          </button>
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Jumlah</span>
            <input
              name="qty"
              value={qty}
              onChange={(e) => setQty(e.target.value.replace(/[^0-9.,]/g, ""))}
              inputMode="decimal"
              className="input pr-16 text-center text-lg font-bold tabular-nums"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-400">
              {unit === "porsi" ? "porsi" : satuan}
            </span>
          </label>
          <button
            type="button"
            onClick={() => step(1)}
            className="btn-ghost size-11 shrink-0 p-0"
            aria-label="Tambah"
          >
            <Plus className="size-5" />
          </button>
        </div>
        {unit === "porsi" && (
          <div className="flex gap-1.5">
            {[0.5, 1, 1.5, 2].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setQty(String(v).replace(".", ","))}
                className={`chip flex-1 justify-center border py-1.5 ${q === v ? "border-brand bg-brand/10 text-brand" : "border-slate-200 dark:border-white/10"}`}
              >
                {nf(v, 1)}
              </button>
            ))}
          </div>
        )}
        <div className="rounded-2xl bg-slate-50 p-3 dark:bg-white/5">
          <div className="flex items-baseline justify-between">
            <span className="text-sm">Kalori</span>
            <b className="text-2xl tabular-nums">
              {n ? nf(n.kcal) : "–"}{" "}
              <span className="text-sm font-medium text-slate-400">kcal</span>
            </b>
          </div>
          <p className="muted mt-1 text-xs tabular-nums">
            {n
              ? `${nf(n.grams)} ${satuan}${premium ? ` · catatan gizi: protein ${nf(n.protein, 1)} g · lemak ${nf(n.fat, 1)} g · karbo ${nf(n.carb, 1)} g` : ""}`
              : "Isi jumlahnya"}
          </p>
        </div>
        <button
          type="button"
          disabled={favPending || !valid}
          onClick={() =>
            startFav(async () =>
              setFavMsg(
                (await addFav(food.id, q, unit)).ok ??
                  "Gagal menyimpan favorit",
              ),
            )
          }
          className="btn-ghost w-full py-2 text-sm"
        >
          <Star className="size-4 text-amber-500" />{" "}
          {favMsg ??
            `Simpan ke favorit (${unit === "porsi" ? `${nf(valid ? q : 1, 1)} porsi` : `${nf(valid ? q : 0)} ${satuan}`})`}
        </button>
        {msg}
        <button
          type="submit"
          disabled={pending || !valid}
          className="btn-primary w-full"
        >
          {pending
            ? "Menambahkan..."
            : `Tambah ke ${MEALS.find((m) => m.key === meal)!.label.toLowerCase()}`}
        </button>
      </form>
    );
  }

  // Langkah 2b: makanan yang tidak ada di database
  if (manual) {
    return (
      <form action={action} className="space-y-3">
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="meal" value={meal} />
        <button
          type="button"
          onClick={() => setManual(false)}
          className="muted -ml-1 inline-flex min-h-8 items-center gap-1 text-sm"
        >
          <ChevronLeft className="size-4" /> Kembali ke pencarian
        </button>
        <label className="block">
          <span className="label">Nama makanan</span>
          <input
            name="name"
            className="input"
            defaultValue={query}
            maxLength={80}
            required
            placeholder="mis. Bakso pak Kumis"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block min-w-0">
            <span className="label">
              Kalori <span className="text-slate-400">(kcal)</span>
            </span>
            <input
              name="kcal"
              className="input"
              inputMode="numeric"
              required
              autoComplete="off"
            />
          </label>
          <label className="block min-w-0">
            <span className="label">
              Protein <span className="text-slate-400">(g, opsional)</span>
            </span>
            <input
              name="protein"
              className="input"
              inputMode="decimal"
              autoComplete="off"
            />
          </label>
        </div>
        <p className="muted text-xs">
          Angkanya bisa dari label kemasan atau info resto.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="fav"
            className="size-4 accent-[var(--color-brand)]"
          />{" "}
          Simpan juga ke favorit
        </label>
        {msg}
        <button type="submit" disabled={pending} className="btn-primary w-full">
          {pending ? "Menambahkan..." : "Tambah"}
        </button>
      </form>
    );
  }

  // Langkah 1: cari
  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">Cari makanan atau minuman</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input px-9"
          placeholder="Cari: nasi, ayam, teh manis…"
          autoComplete="off"
          enterKeyHint="search"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              searchRef.current?.focus();
            }}
            className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400"
            aria-label="Hapus pencarian"
          >
            <X className="size-4" />
          </button>
        )}
      </label>
      {msg}

      {!query.trim() && (
        <>
          {favs.length > 0 && !cat && (
            <div>
              <p className="label flex items-center gap-1">
                <Star className="size-3.5 fill-amber-400 text-amber-400" />{" "}
                Favorit · sekali ketuk
              </p>
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {favs.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Hapus ${f.name} dari favorit?`))
                          startFav(() => deleteFav(f.id));
                      }}
                      className="flex size-8 shrink-0 items-center justify-center rounded-full"
                      aria-label={`Hapus ${f.name} dari favorit`}
                    >
                      <Star className="size-4 fill-amber-400 text-amber-400" />
                    </button>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {f.name}
                      </span>
                      <span className="muted block text-xs tabular-nums">
                        {favQty(f)} · {nf(favKcal(f))} kcal
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={favPending}
                      onClick={() =>
                        startFav(async () => {
                          const r = await addFromFav(f.id, day, meal);
                          setFavMsg(r.ok ?? r.error ?? null);
                        })
                      }
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-brand px-3 text-xs font-semibold text-white disabled:opacity-50"
                      aria-label={`Tambah ${f.name}`}
                    >
                      <Plus className="size-3.5" /> Tambah
                    </button>
                  </li>
                ))}
              </ul>
              {favMsg && (
                <p className="mt-1 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                  {favMsg}
                </p>
              )}
            </div>
          )}
          {freq.length > 0 && !cat && (
            <Collapsible
              id="sering"
              title={<span className="label mb-0">Sering kamu makan</span>}
              hint={`${freq.length} makanan`}
            >
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {freq.map((f) => (
                  <Row key={f.id} f={f} onPick={pick} />
                ))}
              </ul>
            </Collapsible>
          )}
          <label className="block">
            <span className="label">Atau pilih kategori</span>
            <select
              value={cat ?? ""}
              onChange={(e) => setCat(e.target.value || null)}
              className="input"
            >
              <option value="">Semua kategori…</option>
              {KATEGORI.map((k) => (
                <option key={k} value={k}>
                  {kategoriEmoji(k)} {k} (
                  {FOODS.filter((f) => f.c === k).length})
                </option>
              ))}
            </select>
          </label>
        </>
      )}

      {(query.trim() || cat) && (
        <>
          <p className="muted text-xs">
            {results.length
              ? `${results.length}${query.trim() && results.length === 40 ? "+" : ""} hasil · per 1 porsi`
              : "Tidak ketemu di daftar."}
          </p>
          <ul className="-mx-2 max-h-[55vh] divide-y divide-slate-100 overflow-y-auto dark:divide-white/5">
            {results.map((f) => (
              <Row key={f.id} f={f} onPick={pick} />
            ))}
          </ul>
        </>
      )}

      <button
        type="button"
        onClick={() => setManual(true)}
        className="btn-ghost w-full py-2 text-sm"
      >
        <PenLine className="size-4" /> Tidak ada di daftar? Isi manual
      </button>
    </div>
  );
}
