"use client";

import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import ActionForm from "@/components/ActionForm";
import { DayField, Field } from "@/components/Fields";
import { saveGymSession, saveGymTemplate } from "@/app/actions/gym";
import { exKey, RPE_LABEL, setText, type GymSession, type GymSet, type GymTemplate, type ProgramExercise } from "@/lib/gym";

const small = "input min-h-10 px-2 py-1.5 text-center tabular-nums";

/** Isi form program: nama + daftar gerakan (nama, jumlah set, reps). */
export function ProgramFields({ t }: { t?: GymTemplate }) {
  const [rows, setRows] = useState<ProgramExercise[]>(t?.exercises.length ? t.exercises : [{ name: "", sets: 3, reps: "10" }]);
  const set = (i: number, p: Partial<ProgramExercise>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="space-y-3">
      {t && <input type="hidden" name="id" value={t.id} />}
      <input type="hidden" name="exercises" value={JSON.stringify(rows)} />
      <label className="block min-w-0">
        <span className="label">Nama program</span>
        <input name="name" className="input" defaultValue={t?.name} placeholder="mis. Hari A – Dada & trisep" maxLength={60} required />
      </label>
      <div>
        <div className="label grid grid-cols-[minmax(0,1fr)_3.5rem_4rem_2rem] gap-1.5">
          <span>Gerakan</span>
          <span className="text-center">Set</span>
          <span className="text-center">Reps</span>
          <span />
        </div>
        <ul className="space-y-1.5">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_3.5rem_4rem_2rem] items-center gap-1.5">
              <input className="input min-h-10 px-2.5 py-1.5" value={r.name} onChange={(e) => set(i, { name: e.target.value })} placeholder={i === 0 ? "mis. Bench press" : "Gerakan"} maxLength={60} aria-label={`Nama gerakan ${i + 1}`} />
              <input className={small} inputMode="numeric" value={r.sets} onChange={(e) => set(i, { sets: Number(e.target.value.replace(/\D/g, "")) || 0 })} aria-label={`Jumlah set gerakan ${i + 1}`} />
              <input className={small} value={r.reps} onChange={(e) => set(i, { reps: e.target.value })} placeholder="10" maxLength={12} aria-label={`Reps gerakan ${i + 1}`} />
              <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} disabled={rows.length === 1} className="flex size-8 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-500/10" aria-label={`Hapus gerakan ${i + 1}`}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setRows((x) => [...x, { name: "", sets: 3, reps: "10" }])} className="btn-ghost mt-2 w-full py-2 text-sm">
          <Plus className="size-4" /> Tambah gerakan
        </button>
        <p className="muted mt-1.5 text-xs">Reps boleh rentang, mis. 8-12. Beban diisi nanti saat latihan.</p>
      </div>
    </div>
  );
}

type Ex = { name: string; target?: string; sets: { kg: string; reps: string }[] };
const blankSets = (n: number) => Array.from({ length: Math.max(1, Math.min(10, n)) }, () => ({ kg: "", reps: "" }));
const str = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));

/** Isi form satu sesi latihan: info umum + beban per set tiap gerakan. */
export function SessionFields({ template, last, s, today }: { template?: GymTemplate | null; last: Record<string, GymSet[]>; s?: GymSession; today: string }) {
  const [ex, setEx] = useState<Ex[]>(() =>
    s
      ? s.exercises.map((e) => ({ name: e.name, sets: e.sets.map((x) => ({ kg: str(x.kg), reps: str(x.reps) })) }))
      : (template?.exercises ?? []).map((e) => ({ name: e.name, target: `${e.sets} × ${e.reps}`, sets: blankSets(e.sets) })),
  );
  const [rpe, setRpe] = useState<number | null>(s?.rpe ?? null);
  const upd = (i: number, f: (e: Ex) => Ex) => setEx((x) => x.map((e, j) => (j === i ? f(e) : e)));

  return (
    <div className="space-y-4">
      {s && <input type="hidden" name="id" value={s.id} />}
      <input type="hidden" name="template_id" value={s?.template_id ?? template?.id ?? ""} />
      <input type="hidden" name="title" value={s?.title ?? template?.name ?? "Latihan gym"} />
      <input type="hidden" name="exercises" value={JSON.stringify(ex.map((e) => ({ name: e.name, sets: e.sets })))} />
      <input type="hidden" name="rpe" value={rpe ?? ""} />

      <div className="grid grid-cols-2 gap-3">
        <DayField defaultValue={s?.day ?? today} max={today} />
        <Field name="duration_min" label="Durasi" unit="menit" inputMode="numeric" defaultValue={s?.duration_min} />
      </div>

      {ex.length > 0 && (
        <ul className="space-y-3">
          {ex.map((e, i) => {
            const prev = last[exKey(e.name)];
            return (
              <li key={i} className="rounded-2xl border border-slate-200 p-3 dark:border-white/10">
                <div className="mb-2 flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    {e.target != null ? (
                      <b className="block text-sm">{e.name}</b>
                    ) : (
                      <input className="input min-h-10 px-2.5 py-1.5 text-sm font-semibold" value={e.name} onChange={(v) => upd(i, (x) => ({ ...x, name: v.target.value }))} placeholder="Nama gerakan" maxLength={60} aria-label="Nama gerakan" />
                    )}
                    <span className="muted text-xs">
                      {e.target ? `Target ${e.target}` : ""}
                      {e.target && prev ? " · " : ""}
                      {prev ? `Terakhir: ${prev.map((p) => setText(p)).join(", ")}` : e.target ? "" : "Belum pernah dicatat"}
                    </span>
                  </div>
                  <button type="button" onClick={() => setEx((x) => x.filter((_, j) => j !== i))} className="flex size-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" aria-label={`Lewati ${e.name || "gerakan"}`} title="Lewati gerakan ini">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-xs">
                  <span className="muted">Set</span>
                  <span className="muted text-center">Beban (kg)</span>
                  <span className="muted text-center">Reps</span>
                  {e.sets.map((x, k) => (
                    <div key={k} className="contents">
                      <span className="flex items-center font-semibold tabular-nums">{k + 1}</span>
                      <input className={small} inputMode="decimal" value={x.kg} placeholder={str(prev?.[k]?.kg ?? prev?.at(-1)?.kg) || "0"} onChange={(v) => upd(i, (y) => ({ ...y, sets: y.sets.map((z, m) => (m === k ? { ...z, kg: v.target.value.replace(/[^0-9.,]/g, "") } : z)) }))} aria-label={`${e.name} set ${k + 1} beban`} />
                      <input className={small} inputMode="numeric" value={x.reps} placeholder={str(prev?.[k]?.reps ?? prev?.at(-1)?.reps) || "0"} onChange={(v) => upd(i, (y) => ({ ...y, sets: y.sets.map((z, m) => (m === k ? { ...z, reps: v.target.value.replace(/\D/g, "") } : z)) }))} aria-label={`${e.name} set ${k + 1} reps`} />
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => upd(i, (y) => ({ ...y, sets: [...y.sets, { ...(y.sets.at(-1) ?? { kg: "", reps: "" }) }].slice(0, 10) }))} className="btn-ghost flex-1 py-1.5 text-xs">
                    <Plus className="size-3.5" /> Set
                  </button>
                  <button type="button" disabled={e.sets.length <= 1} onClick={() => upd(i, (y) => ({ ...y, sets: y.sets.slice(0, -1) }))} className="btn-ghost flex-1 py-1.5 text-xs disabled:opacity-40">
                    <Minus className="size-3.5" /> Set
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" onClick={() => setEx((x) => [...x, { name: "", sets: blankSets(3) }])} className="btn-ghost w-full py-2 text-sm">
        <Plus className="size-4" /> Tambah gerakan {ex.length ? "lain" : "(opsional)"}
      </button>
      <p className="muted -mt-2 text-xs">Kotak abu-abu = angka latihan terakhir. Kosongkan set yang tidak dikerjakan.</p>

      <fieldset>
        <legend className="label">Seberapa berat rasanya? (RPE 1–10)</legend>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rpe === n}
              onClick={() => setRpe(rpe === n ? null : n)}
              className={`h-9 rounded-lg text-sm font-semibold tabular-nums transition ${rpe === n ? "bg-brand text-white" : "bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300"}`}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="muted mt-1 text-xs">{rpe ? `${rpe} = ${RPE_LABEL[rpe]}` : "Opsional. 7–8 = berat tapi masih bisa 2–3 rep lagi."}</p>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field name="active_kcal" label="Kalori aktif" unit="kcal" inputMode="numeric" defaultValue={s?.active_kcal} />
        <label className="block min-w-0">
          <span className="label">Catatan</span>
          <input name="note" className="input" defaultValue={s?.note ?? ""} maxLength={500} placeholder="opsional" />
        </label>
      </div>
    </div>
  );
}

/** Form tambah program; dikosongkan setelah tersimpan. */
export function NewProgram() {
  const [n, setN] = useState(0);
  return (
    <ActionForm action={saveGymTemplate} submitLabel="Simpan program" onSuccess={() => setTimeout(() => setN((x) => x + 1), 900)}>
      <ProgramFields key={n} />
    </ActionForm>
  );
}

/** Form catat latihan; dikosongkan setelah tersimpan. */
export function SessionLogger(props: { template: GymTemplate | null; last: Record<string, GymSet[]>; today: string }) {
  const [n, setN] = useState(0);
  return (
    <ActionForm action={saveGymSession} submitLabel="Simpan latihan" onSuccess={() => setTimeout(() => setN((x) => x + 1), 1200)}>
      <SessionFields key={`${props.template?.id ?? "q"}-${n}`} {...props} />
    </ActionForm>
  );
}
