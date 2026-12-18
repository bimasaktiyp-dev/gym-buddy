"use client";

import { useState, useTransition } from "react";
import { rejectPremium, setPremium } from "@/app/actions/premium";

const PILIHAN = [
  { v: "1", t: "1 bln" },
  { v: "3", t: "3 bln" },
  { v: "6", t: "6 bln" },
  { v: "12", t: "12 bln" },
  { v: "forever", t: "Tanpa batas" },
];

/** Tombol durasi Premium untuk satu akun. mode "request" = setujui/tolak permintaan; "manage" = atur/perpanjang/jadikan Free. */
export default function PremiumButtons({ username, name, mode, isPremium = false }: { username: string; name: string; mode: "request" | "manage"; isPremium?: boolean }) {
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const run = (fn: () => Promise<{ ok?: string; error?: string } | void>) =>
    start(async () => {
      const r = await fn();
      setMsg(r ?? { ok: `Permintaan ${name} ditolak.` });
    });
  return (
    <div className="space-y-1.5">
      <p className="muted text-[11px]">{mode === "request" ? "Setujui dengan durasi:" : isPremium ? "Perpanjang (dihitung dari tanggal habis):" : "Jadikan Premium:"}</p>
      <div className="flex flex-wrap gap-1.5">
        {PILIHAN.map((p) => (
          <button
            key={p.v}
            type="button"
            disabled={busy}
            onClick={() => run(() => setPremium(username, p.v))}
            className="min-h-9 rounded-full border border-amber-400/60 bg-amber-400/10 px-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-400/20 disabled:opacity-50 dark:text-amber-200"
          >
            {p.t}
          </button>
        ))}
        {mode === "request" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => rejectPremium(username))}
            className="min-h-9 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-500 disabled:opacity-50 dark:border-white/10"
          >
            Tolak
          </button>
        ) : (
          isPremium && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirm(`Jadikan ${name} akun Free? Datanya tetap tersimpan.`) && run(() => setPremium(username, "free"))}
              className="min-h-9 rounded-full border border-red-300 px-3 text-xs font-semibold text-red-600 disabled:opacity-50 dark:border-red-500/40 dark:text-red-400"
            >
              Jadikan Free
            </button>
          )
        )}
      </div>
      {msg && <p className={`text-xs ${msg.error ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}>{msg.error ?? msg.ok}</p>}
    </div>
  );
}
