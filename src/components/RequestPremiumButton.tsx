"use client";

import { useState, useTransition } from "react";
import { Crown, Hourglass } from "lucide-react";
import { requestPremium } from "@/app/actions/premium";

export default function RequestPremiumButton({ pending: initial }: { pending: boolean }) {
  const [sent, setSent] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (sent) {
    return (
      <p className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-slate-100 px-3 py-2.5 text-sm dark:bg-white/5">
        <Hourglass className="size-4 text-amber-500" /> {msg ?? "Permintaan terkirim, menunggu persetujuan master."}
      </p>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        start(async () => {
          const r = await requestPremium();
          setMsg(r.ok ?? r.error ?? null);
          setSent(true);
        })
      }
      className="btn-primary flex-1"
    >
      <Crown className="size-4" /> {busy ? "Mengirim..." : "Minta Premium"}
    </button>
  );
}
