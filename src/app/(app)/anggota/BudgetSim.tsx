"use client";

import { useState } from "react";
import { MODEL_PRICE, costUsd } from "@/lib/pricing";

/** Simulasi biaya AI baca foto per bulan. */
export default function BudgetSim({ avgInput, avgOutput, measured, rate, currentModel, people }: {
  avgInput: number;
  avgOutput: number;
  measured: number;
  rate: number;
  currentModel: string;
  people: number;
}) {
  const [orang, setOrang] = useState(Math.max(1, people));
  const [perHari, setPerHari] = useState(3);
  const [model, setModel] = useState(Object.keys(MODEL_PRICE).find((k) => currentModel.startsWith(k)) ?? "claude-opus-5-5");

  const perFoto = costUsd(model, avgInput, avgOutput);
  const fotoBulan = orang * perHari * 30;
  const bulan = perFoto * fotoBulan;
  const rp = (usd: number) => `Rp${Math.round(usd * rate).toLocaleString("id-ID")}`;
  const usd = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: v < 1 ? 3 : 2, maximumFractionDigits: v < 1 ? 3 : 2 })}`;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label">Jumlah orang</span>
          <input type="number" min={1} max={30} className="input" value={orang} onChange={(e) => setOrang(Math.max(1, Number(e.target.value) || 1))} />
        </label>
        <label className="block">
          <span className="label">Foto per orang/hari</span>
          <input type="number" min={1} max={20} className="input" value={perHari} onChange={(e) => setPerHari(Math.max(1, Number(e.target.value) || 1))} />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {Object.entries(MODEL_PRICE).map(([k, p]) => (
          <button
            key={k}
            type="button"
            onClick={() => setModel(k)}
            className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${model === k ? "border-brand bg-brand/10 text-brand dark:text-[#6aa8ff]" : "border-slate-200 dark:border-white/10"}`}
          >
            {p.name.replace("Claude ", "")}
            {currentModel.startsWith(k) && <span className="block text-[9px] font-normal opacity-70">dipakai sekarang</span>}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-slate-50 p-3 dark:bg-navy-950/60">
          <div className="muted text-[11px]">Per foto</div>
          <div className="text-lg font-bold tabular-nums">{rp(perFoto)}</div>
          <div className="muted text-[11px] tabular-nums">{usd(perFoto)}</div>
        </div>
        <div className="rounded-2xl bg-brand/10 p-3">
          <div className="muted text-[11px]">Per bulan ({fotoBulan.toLocaleString("id-ID")} foto)</div>
          <div className="text-lg font-bold tabular-nums">{rp(bulan)}</div>
          <div className="muted text-[11px] tabular-nums">{usd(bulan)}</div>
        </div>
      </div>
      <p className="muted text-[11px] leading-relaxed">
        Dasar hitung: ±{avgInput.toLocaleString("id-ID")} token masuk + ±{avgOutput.toLocaleString("id-ID")} token keluar per foto
        {measured > 0 ? ` (rata-rata nyata dari ${measured} foto).` : " (perkiraan, belum ada foto tercatat)."} Kurs Rp{rate.toLocaleString("id-ID")}/USD.
        Model lebih murah perlu dites dulu ketepatan bacanya sebelum dipakai.
      </p>
    </div>
  );
}
