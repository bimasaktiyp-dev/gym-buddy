import { Activity, Bike, Dumbbell, Footprints, PersonStanding, Volleyball, Waves } from "lucide-react";
import { WARNA_SPORT } from "@/lib/constants";

const ICON = {
  tennis: Volleyball,
  renang: Waves,
  treadmill: Footprints,
  gym: Dumbbell,
  lari: PersonStanding,
  sepeda: Bike,
  lainnya: Activity,
} as const;

/** Ikon sport dalam lingkaran berwarna (warna tetap per sport). */
export function SportIcon({ kind, size = 36 }: { kind: string; size?: number }) {
  const Icon = ICON[kind as keyof typeof ICON] ?? Activity;
  const color = WARNA_SPORT[kind] ?? "var(--chart-text)";
  return (
    <span
      className="relative flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size, color }}
      aria-hidden
    >
      <span className="absolute inset-0 rounded-full opacity-15" style={{ background: color }} />
      <Icon className="relative" style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}
