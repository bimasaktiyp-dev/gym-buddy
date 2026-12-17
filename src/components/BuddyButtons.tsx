"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { cancelInvite, removeBuddy, respondInvite } from "@/app/actions/buddy";

/** Tombol Terima / Tolak undangan. */
export function RespondButtons({ id }: { id: number }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const run = (accept: boolean) =>
    start(async () => {
      const r = await respondInvite(id, accept);
      if (r.error) setErr(r.error);
    });
  return (
    <div>
      <div className="flex gap-2">
        <button type="button" disabled={pending} onClick={() => run(true)} className="btn-primary press flex-1 py-2.5">
          <Check className="size-4" strokeWidth={3} /> Terima
        </button>
        <button type="button" disabled={pending} onClick={() => run(false)} className="btn-ghost press flex-1 py-2.5">
          <X className="size-4" /> Tolak
        </button>
      </div>
      {err && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{err}</p>}
    </div>
  );
}

/** Tombol kecil: batalkan undangan / hapus buddy (dengan konfirmasi). */
export function SmallAction({ id, kind, name }: { id: number; kind: "cancel" | "remove"; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (kind === "remove" && !confirm(`Hapus ${name} dari gym buddy? Kalian tidak bisa saling lihat progres lagi.`)) return;
        start(async () => {
          await (kind === "cancel" ? cancelInvite(id) : removeBuddy(id));
        });
      }}
      className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-red-600 disabled:opacity-40 dark:hover:bg-white/5"
    >
      {pending ? "..." : kind === "cancel" ? "Batalkan" : "Hapus"}
    </button>
  );
}
