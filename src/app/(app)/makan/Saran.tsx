"use client";

import { useState, useTransition } from "react";
import { Check, Lightbulb, Plus } from "lucide-react";
import { addCombo } from "@/app/actions/food";
import Collapsible from "@/components/Collapsible";
import type { SaranMeal } from "@/lib/saran";

const nf = (n: number, d = 0) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: d });

/** Kolom saran: budget kalori tiap waktu makan + 2 pilihan paket yang bisa ditambah sekali ketuk. */
export default function Saran({
  meals,
  day,
  target,
}: {
  meals: (Omit<SaranMeal, "options"> & {
    options: {
      items: {
        id: number;
        name: string;
        qty: number;
        unit: string;
        kcal: number;
      }[];
      kcal: number;
      protein: number;
    }[];
  })[];
  day: string;
  target: number;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<Record<string, string>>({});
  return (
    <section id="saran" className="card scroll-mt-20">
      <Collapsible
        id="saran"
        defaultOpen={false}
        title={
          <h2 className="card-title">
            <Lightbulb className="size-4 text-amber-500" /> Saran menu hari ini
          </h2>
        }
        hint="Lihat"
      >
        <div className="space-y-3 pt-3">
          <div>
            <p className="muted text-xs leading-relaxed">
              Dari target {nf(target)} kcal: sarapan ±25%, siang ±35%, malam
              ±30%, buah ±10%. Isi piring: lauk protein + sayur + karbo
              secukupnya (pedoman Isi Piringku). Ganti tiap hari.
            </p>
          </div>
          {meals.map((m) => (
            <div
              key={m.key}
              className="rounded-2xl bg-slate-50 p-3 dark:bg-white/5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold">{m.label}</h3>
                <span className="muted text-xs tabular-nums">
                  {m.eaten > 0 ? `${nf(m.eaten)} / ` : "±"}
                  {nf(m.budget)} kcal
                </span>
              </div>
              {m.options.length === 0 ? (
                <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                  <Check className="size-3.5" />{" "}
                  {m.left >= 0
                    ? "Sudah cukup untuk waktu makan ini."
                    : `Lewat ${nf(-m.left)} kcal, waktu makan lain bisa dibuat lebih ringan.`}
                </p>
              ) : (
                <>
                  {m.eaten > 0 && (
                    <p className="muted mt-0.5 text-xs">
                      Sisa ±{nf(m.left)} kcal untuk waktu makan ini:
                    </p>
                  )}
                  <ul className="mt-2 space-y-2">
                    {m.options.map((o, i) => {
                      const k = `${m.key}-${i}`;
                      return (
                        <li
                          key={k}
                          className="rounded-xl bg-white p-2.5 dark:bg-navy-900"
                        >
                          <p className="text-[13px] leading-snug">
                            {o.items
                              .map(
                                (it) =>
                                  `${it.name} ${nf(it.qty, 1)} ${it.unit}`,
                              )
                              .join(" + ")}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="muted text-xs tabular-nums">
                              ±{nf(o.kcal)} kcal · protein {nf(o.protein)} g
                            </span>
                            {msg[k] ? (
                              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                {msg[k]}
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() =>
                                  start(async () => {
                                    const r = await addCombo(
                                      day,
                                      m.key,
                                      o.items.map((it) => ({
                                        id: it.id,
                                        qty: it.qty,
                                      })),
                                    );
                                    setMsg((x) => ({
                                      ...x,
                                      [k]: r.ok
                                        ? "Ditambahkan ✓"
                                        : (r.error ?? "Gagal"),
                                    }));
                                  })
                                }
                                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-brand px-3 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                <Plus className="size-3.5" /> Makan ini
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          ))}
          <p className="muted text-[11px] leading-relaxed">
            Porsi pakai ukuran rumah tangga di database (bisa dicek saat
            menambah). Ini panduan umum, bukan resep dokter/ahli gizi.
          </p>
        </div>
      </Collapsible>
    </section>
  );
}
