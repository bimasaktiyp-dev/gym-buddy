"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Calculator, PersonStanding, Camera, Dumbbell, GlassWater, HeartHandshake, LayoutDashboard, LayoutGrid, Lock, LogOut, UsersRound, NotebookPen, Ruler, UserRound, Utensils, X } from "lucide-react";
import { Logo } from "./Brand";
import { logout } from "@/app/actions/auth";
import { ThemeButton } from "./Theme";

const MENU = [
  { href: "/", label: "Dashboard", short: "Beranda", icon: LayoutDashboard },
  { href: "/input", label: "Catat berat & kalori", short: "Catat", icon: NotebookPen },
  { href: "/makan", label: "Makanan", short: "Makan", icon: Utensils },
  { href: "/aktivitas", label: "Olahraga", short: "Olahraga", icon: Activity },
  { href: "/gym", label: "Gym", short: "Gym", icon: Dumbbell },
  { href: "/upload", label: "Upload screenshot", short: "Upload", icon: Camera },
  { href: "/komposisi", label: "Komposisi tubuh", short: "Komposisi", icon: PersonStanding },
  { href: "/lingkar", label: "Lingkar perut", short: "Lingkar", icon: Ruler },
  { href: "/minum", label: "Minum air", short: "Minum", icon: GlassWater },
  { href: "/berdua", label: "Gym buddy", short: "Buddy", icon: HeartHandshake },
  { href: "/kalkulator", label: "Kalkulator", short: "Hitung", icon: Calculator },
  { href: "/profil", label: "Profil & target", short: "Profil", icon: UserRound },
];
// Bar bawah HP: 4 menu paling sering + tombol "Menu" yang membuka semua menu.
const ANGGOTA = { href: "/anggota", label: "Anggota & premium", short: "Anggota", icon: UsersRound };
/** Menu khusus akun Premium (akun Free melihatnya dengan gembok). */
const PREMIUM_MENU = ["/upload", "/komposisi"];

type NavProps = { name: string; invites?: number; premium?: boolean; master?: boolean; requests?: number };

const MOBILE = ["/", "/makan", "/upload", "/aktivitas"].map((h) => MENU.find((m) => m.href === h)!);

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

/** Menu: sidebar di layar lebar, bar bawah di HP (Upload jadi tombol bulat di tengah). */
export default function Navigation({ name, invites = 0, premium = true, master = false, requests = 0 }: NavProps) {
  const path = usePathname();
  const menu = master ? [...MENU, ANGGOTA] : MENU;
  const locked = (href: string) => !premium && PREMIUM_MENU.includes(href);
  return (
    <>
      {/* Sidebar (tablet/laptop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-6 md:flex dark:border-white/5 dark:bg-navy-900">
        <div className="px-2">
          <Logo size={34} tagline />
        </div>
        <nav className="mt-8 flex-1 space-y-1">
          {menu.map((m) => {
            const active = isActive(path, m.href);
            return (
              <Link
                key={m.href}
                href={m.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active ? "bg-brand/10 text-brand dark:bg-brand/15 dark:text-[#6aa8ff]" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                }`}
              >
                <m.icon className="size-[18px]" strokeWidth={2.2} />
                <span className="flex-1">{m.label}</span>
                {locked(m.href) && <Lock className="size-3.5 text-amber-500" aria-label="Premium" />}
                {m.href === "/anggota" && requests > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{requests}</span>}
                {m.href === "/berdua" && invites > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{invites}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-white/5">
          <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-brand to-mint text-sm font-bold text-white">{name[0]}</span>
          <span className="flex-1 text-sm font-semibold">{name}</span>
          <ThemeButton className="size-8 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-white/10" />
          <form action={logout}>
            <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-white/10" aria-label="Keluar">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </aside>

      {/* Bar bawah (HP) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-white/5 dark:bg-navy-900">
        <ul className="mx-auto grid max-w-lg grid-cols-5 items-end">
          {MOBILE.map((m) => {
            const active = isActive(path, m.href);
            if (m.href === "/upload") {
              return (
                <li key={m.href} className="flex justify-center">
                  <Link
                    href={m.href}
                    aria-label={m.label}
                    className={`relative -mt-6 mb-1 flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-brand to-mint text-white shadow-lg shadow-brand/40 ring-4 ring-[#f2f5fa] transition active:scale-95 dark:ring-navy-950 ${active ? "brightness-110" : ""}`}
                  >
                    <Camera className="size-6" strokeWidth={2.2} />
                    {locked(m.href) && (
                      <span className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-amber-500 ring-2 ring-white dark:ring-navy-900">
                        <Lock className="size-3 text-white" />
                      </span>
                    )}
                  </Link>
                </li>
              );
            }
            return (
              <li key={m.href}>
                <Link
                  href={m.href}
                  className={`flex flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-semibold transition ${active ? "text-brand dark:text-[#6aa8ff]" : "text-slate-400 dark:text-slate-500"}`}
                >
                  <span className="relative">
                    <m.icon className="size-[22px]" strokeWidth={active ? 2.4 : 2} />
                    {m.href === "/berdua" && invites > 0 && <span className="absolute -right-1.5 -top-1 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white ring-2 ring-white dark:ring-navy-900">{invites}</span>}
                  </span>
                  {m.short}
                </Link>
              </li>
            );
          })}
          <li>
            <MoreMenu path={path} invites={invites + requests} menu={menu} locked={locked} requests={requests} />
          </li>
        </ul>
      </nav>
    </>
  );
}

/** Tombol "Menu" di bar bawah HP: lembar berisi semua menu. Tertutup otomatis saat pindah halaman. */
function MoreMenu({ path, invites, menu, locked, requests }: { path: string; invites: number; menu: typeof MENU; locked: (h: string) => boolean; requests: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.close(), [path]);
  const active = !MOBILE.some((m) => isActive(path, m.href));
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={`flex w-full flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-semibold transition ${active ? "text-brand dark:text-[#6aa8ff]" : "text-slate-400 dark:text-slate-500"}`}
      >
        <span className="relative">
          <LayoutGrid className="size-[22px]" strokeWidth={active ? 2.4 : 2} />
          {invites > 0 && <span className="absolute -right-1.5 -top-1 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white ring-2 ring-white dark:ring-navy-900">{invites}</span>}
        </span>
        Menu
      </button>
      <dialog
        ref={ref}
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="edit-sheet m-0 mt-auto w-full max-w-none rounded-t-3xl bg-white p-0 text-slate-900 backdrop:bg-black/50 dark:bg-navy-900 dark:text-slate-100"
        aria-label="Semua menu"
      >
        <div className="flex items-center justify-between px-4 pb-1 pt-3">
          <h2 className="font-semibold">Semua menu</h2>
          <button type="button" aria-label="Tutup" onClick={() => ref.current?.close()} className="rounded-full p-1.5 hover:bg-slate-100 dark:hover:bg-white/5">
            <X className="size-5" />
          </button>
        </div>
        <ul className="grid grid-cols-4 gap-2 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {menu.map((m) => {
            const on = isActive(path, m.href);
            return (
              <li key={m.href}>
                <Link
                  href={m.href}
                  onClick={() => ref.current?.close()}
                  className={`relative flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center text-[11px] font-semibold leading-tight ${on ? "bg-brand/10 text-brand dark:text-[#6aa8ff]" : "bg-slate-50 dark:bg-white/5"}`}
                >
                  <m.icon className="size-[22px]" strokeWidth={2.1} />
                  {m.short === "Hitung" ? "Kalkulator" : m.short}
                  {m.href === "/berdua" && invites - requests > 0 && <span className="absolute right-2 top-2 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">{invites - requests}</span>}
                  {m.href === "/anggota" && requests > 0 && <span className="absolute right-2 top-2 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">{requests}</span>}
                  {locked(m.href) && <Lock className="absolute right-2 top-2 size-3.5 text-amber-500" aria-label="Premium" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
