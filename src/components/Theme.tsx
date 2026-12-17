"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

export type ThemePref = "light" | "dark" | "system";
const KEY = "gb-theme";
const DEFAULT: ThemePref = "dark";

/**
 * Dijalankan di <head> sebelum halaman tampil, supaya tidak berkedip putih.
 * Default gelap; pilihan disimpan di HP (localStorage).
 */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("${KEY}")||"${DEFAULT}";var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",d?"#0b1a30":"#f2f5fa");}catch(e){document.documentElement.classList.add("dark")}})();`;

function apply(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1a30" : "#f2f5fa");
}

const listeners = new Set<() => void>();
function read(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" || v === "system" ? v : DEFAULT;
}
function setPref(p: ThemePref) {
  localStorage.setItem(KEY, p);
  apply(p);
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && (apply(read()), l());
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}
function useThemePref() {
  return useSyncExternalStore(subscribe, read, () => DEFAULT);
}

/** Ikuti perubahan mode HP kalau pilihannya "Otomatis". */
function useSystemFollow(pref: ThemePref) {
  useEffect(() => {
    if (pref !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => {
      apply("system");
      listeners.forEach((l) => l());
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [pref]);
}

/** Tombol ikon kecil (header & sidebar): ganti terang ↔ gelap. */
export function ThemeButton({ className = "" }: { className?: string }) {
  const pref = useThemePref();
  useSystemFollow(pref);
  const isDark = useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => true,
  );
  return (
    <button
      type="button"
      onClick={() => setPref(isDark ? "light" : "dark")}
      aria-label={isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      title={isDark ? "Mode terang" : "Mode gelap"}
      className={`press flex size-9 items-center justify-center rounded-full ${className}`}
    >
      {isDark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}

const OPTIONS: { v: ThemePref; label: string; icon: typeof Sun }[] = [
  { v: "light", label: "Terang", icon: Sun },
  { v: "dark", label: "Gelap", icon: Moon },
  { v: "system", label: "Ikut HP", icon: Monitor },
];

/** Pilihan lengkap (di Profil). */
export function ThemePicker() {
  const pref = useThemePref();
  useSystemFollow(pref);
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tampilan">
      {OPTIONS.map(({ v, label, icon: Icon }) => {
        const on = pref === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setPref(v)}
            className={`press flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-semibold transition ${
              on ? "border-brand bg-brand/10 text-brand dark:text-[#6aa8ff]" : "border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300"
            }`}
          >
            <Icon className="size-5" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
