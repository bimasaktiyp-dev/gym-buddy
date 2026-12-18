"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, BarChart3, Camera, ChevronRight, Crown, Dumbbell, Lightbulb, Lock, PersonStanding, Ruler, Scale, Utensils } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import { DayField, Field } from "@/components/Fields";
import { saveNutrition, saveWeight } from "@/app/actions/data";

const TABS = [
  { key: "berat", label: "Berat", icon: Scale },
  { key: "makan", label: "Kalori makan", icon: Utensils },
] as const;

const GROUPS = [
  {
    title: "Catatan lain ada di menu sendiri",
    links: [
      { href: "/makan", icon: Utensils, label: "Makanan", sub: "cari makanan, kalori dihitung otomatis" },
      { href: "/aktivitas#catat", icon: Activity, label: "Olahraga", sub: "tennis, renang, treadmill, dll." },
      { href: "/gym", icon: Dumbbell, label: "Gym", sub: "program pelatih & beban per gerakan" },
      { href: "/lingkar", icon: Ruler, label: "Lingkar perut", sub: "ukur seminggu sekali" },
      { href: "/makan#rekap", icon: BarChart3, label: "Rekap gizi", sub: "protein, lemak, karbo 7 hari" },
    ],
  },
  {
    title: "Data lengkap",
    premium: true,
    links: [
      { href: "/komposisi", icon: PersonStanding, label: "Komposisi tubuh", sub: "12 angka timbangan OKOK" },
      { href: "/upload", icon: Camera, label: "Upload screenshot", sub: "OKOK & Huawei Health dibaca AI" },
      { href: "/makan#saran", icon: Lightbulb, label: "Saran menu", sub: "paket makan sesuai sisa kalori" },
    ],
  },
];
type Key = (typeof TABS)[number]["key"];

export default function InputTabs({ today, premium }: { today: string; premium: boolean }) {
  const [tab, setTab] = useState<Key>("berat");

  // Link dari dashboard: /input#makan dst.
  useEffect(() => {
    const pick = () => {
      const h = window.location.hash.slice(1);
      if (TABS.some((t) => t.key === h)) setTab(h as Key);
    };
    pick();
    window.addEventListener("hashchange", pick);
    return () => window.removeEventListener("hashchange", pick);
  }, []);

  return (
    // min-w-0: tanpa ini baris tab melebarkan kartu (488px di HP 375px) → halaman harus di-zoom out
    <section className="card min-w-0 p-0">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-100 p-2 dark:border-white/5" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
              history.replaceState(null, "", `#${t.key}`);
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              tab === t.key ? "bg-brand text-white shadow-sm shadow-brand/30" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
            }`}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {tab === "berat" && (
          <ActionForm key="berat" action={saveWeight} submitLabel="Simpan berat">
            <p className="muted text-sm">Timbang pagi setelah bangun tidur, sebelum makan/minum.</p>
            <div className="grid grid-cols-2 gap-3">
              <DayField defaultValue={today} max={today} />
              <Field name="weight" label="Berat" unit="kg" required />
            </div>
          </ActionForm>
        )}

        {tab === "makan" && (
          <ActionForm key="makan" action={saveNutrition} submitLabel="Simpan makan">
            <p className="muted text-sm">
              Cuma tahu totalnya? Isi di sini. Mau dihitung per makanan, pakai{" "}
              <Link href="/makan" className="font-semibold text-brand underline">menu Makanan</Link> (angka di sini akan diganti totalnya).
            </p>
            <DayField defaultValue={today} max={today} />
            <div className="grid grid-cols-2 gap-3">
              <Field name="kcal" label="Kalori masuk" unit="kcal" inputMode="numeric" />
              <Field name="protein" label="Protein" unit="g" inputMode="numeric" />
            </div>
          </ActionForm>
        )}



        {GROUPS.map((g) => (
        <div key={g.title}>
        <p className="label mt-5 flex items-center gap-1.5">
          {g.title}
          {g.premium && (
            <span className="chip gap-1 bg-amber-500/15 px-2 py-0 text-[10px] text-amber-700 dark:text-amber-300">
              <Crown className="size-3" /> Premium
            </span>
          )}
        </p>
        <ul className="space-y-1.5">
          {g.links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2.5 text-sm dark:bg-white/5">
                <l.icon className="size-4 shrink-0 text-brand" />
                <span className="min-w-0 flex-1">
                  <b className="block">{l.label}</b>
                  <span className="muted block truncate text-xs">{l.sub}</span>
                </span>
                {g.premium && !premium ? <Lock className="size-4 shrink-0 text-amber-500" aria-label="Premium" /> : <ChevronRight className="size-4 shrink-0 text-slate-400" />}
              </Link>
            </li>
          ))}
        </ul>
        </div>
        ))}
      </div>
    </section>
  );
}
