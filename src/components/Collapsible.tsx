"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Bagian yang bisa diciutkan. Buka/tutupnya diingat per perangkat (localStorage `lipat-<id>`).
 * `title` = isi baris judul (selalu kelihatan), `hint` = teks kecil saat diciutkan.
 */
export default function Collapsible({
  id,
  title,
  hint,
  defaultOpen = true,
  className = "",
  children,
}: {
  id: string;
  title: ReactNode;
  hint?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    const v = localStorage.getItem(`lipat-${id}`);
    // Dibuka lewat tautan langsung (mis. /makan#saran) → selalu terbuka
    const target = location.hash === `#${id}`;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- baca pilihan tersimpan setelah hidrasi
    if (target || v) setOpen(target || v === "buka");
    const onHash = () => location.hash === `#${id}` && setOpen(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [id]);
  const toggle = () =>
    setOpen((o) => {
      localStorage.setItem(`lipat-${id}`, o ? "tutup" : "buka");
      return !o;
    });

  return (
    <div className={className}>
      <button type="button" onClick={toggle} aria-expanded={open} className="flex w-full items-center gap-2 text-left">
        <span className="min-w-0 flex-1">{title}</span>
        {!open && hint && <span className="muted shrink-0 text-xs">{hint}</span>}
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {children}
        </div>
      </div>
    </div>
  );
}
