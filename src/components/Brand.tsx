import Image from "next/image";

/** Logo Gym Buddy: dumbbell + panah naik, dengan tulisan. */
export function Logo({ size = 36, withText = true, tagline = false, light = false }: { size?: number; withText?: boolean; tagline?: boolean; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image src="/logo-mark-sm.png" alt="" width={size * 1.36} height={size} priority className="shrink-0" style={{ height: size, width: "auto" }} />
      {withText && (
        <span className="leading-none">
          <span className={`font-display block text-[17px] font-extrabold tracking-tight ${light ? "text-white" : "text-navy-800 dark:text-white"}`}>
            GYM <span className="text-brand">BUDDY</span>
          </span>
          {tagline && <span className={`mt-1 block text-[9px] font-semibold tracking-[0.2em] ${light ? "text-white/60" : "muted"}`}>TRACKING YOUR PROGRESS</span>}
        </span>
      )}
    </span>
  );
}
