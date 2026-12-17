/** Kerangka abu-abu yang langsung tampil saat pindah menu, sementara data dimuat. */
export default function Loading() {
  const bar = "animate-pulse rounded-3xl bg-slate-200/70 dark:bg-white/5";
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat">
      <div className={`${bar} h-40`} />
      <div className="grid grid-cols-2 gap-2.5">
        <div className={`${bar} h-24`} />
        <div className={`${bar} h-24`} />
      </div>
      <div className={`${bar} h-56`} />
      <div className={`${bar} h-40`} />
    </div>
  );
}
