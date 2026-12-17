"use client";

import { useEffect, useState } from "react";

/**
 * Bungkus kartu: muncul pelan (naik + fade) langsung dari CSS.
 * Dulu menunggu JavaScript + IntersectionObserver dulu → di HP isi halaman kosong 1–2 detik sebelum muncul.
 */
export function Reveal({ children, delay = 0, className = "", as: Tag = "div" }: { children: React.ReactNode; delay?: number; className?: string; as?: "div" | "section" }) {
  return (
    <Tag className={`reveal ${className}`} style={{ "--d": `${Math.min(delay, 120)}ms` } as React.CSSProperties}>
      {children}
    </Tag>
  );
}

/** Angka yang menghitung naik dari 0 ke nilainya. */
export function CountUp({ value, digits = 0, duration = 900 }: { value: number; digits?: number; duration?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration);
      setShown(value * (1 - (1 - k) ** 3)); // ease-out
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{shown.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits })}</>;
}
