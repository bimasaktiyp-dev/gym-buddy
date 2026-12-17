"use client";

import { useTransition } from "react";
import { BedDouble, Dumbbell } from "lucide-react";
import { setDayFlag } from "@/app/actions/data";

export default function DayFlags({ gym, rest }: { gym: boolean; rest: boolean }) {
  const [pending, start] = useTransition();
  const chip = (on: boolean) =>
    `chip border py-1.5 transition ${on ? "border-transparent bg-brand text-white shadow-sm shadow-brand/30" : "border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-navy-850 dark:text-slate-300"}`;
  return (
    <div className="flex flex-wrap gap-2" aria-busy={pending}>
      <button type="button" disabled={pending} className={chip(gym)} onClick={() => start(() => setDayFlag("gym", !gym))} aria-pressed={gym}>
        <Dumbbell className="size-3.5" /> Gym hari ini
      </button>
      <button type="button" disabled={pending} className={chip(rest)} onClick={() => start(() => setDayFlag("rest_day", !rest))} aria-pressed={rest}>
        <BedDouble className="size-3.5" /> Hari istirahat
      </button>
    </div>
  );
}
