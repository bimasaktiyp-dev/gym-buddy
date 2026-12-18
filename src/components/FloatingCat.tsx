"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PawPrint, X } from "lucide-react";
import { BMI_CATS, bmi, bmiCat, weightAtBmi } from "@/lib/calc";
import { CatSvg, fatness, useTween } from "./CatArt";

const SIZE = 92;
const IDEAL_BMI = 22.9;
const KEY_POS = "oyen-pos";
const KEY_HIDE = "oyen-hidden";
const nf = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

type Pos = { x: number; y: number };
type Props = { kg: number; heightCm: number; targetKg: number | null; name: string };

/** Posisi bawaan: kanan bawah, di atas menu bawah HP. */
function defaultPos(): Pos {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return w >= 768 ? { x: w - SIZE - 28, y: h - SIZE - 28 } : { x: w - SIZE - 8, y: h - SIZE - 104 };
}
const clamp = (p: Pos): Pos => ({
  x: Math.min(Math.max(4, p.x), window.innerWidth - SIZE - 4),
  y: Math.min(Math.max(60, p.y), window.innerHeight - SIZE - 70),
});

/**
 * Si Oyen melayang di atas semua halaman. Badannya mengikuti BMI.
 * Ketuk = lompat & bicara, ketuk cepat berkali-kali = kegelian, tahan = detail, geser = pindah tempat.
 */
export default function FloatingCat({ kg, heightCm, targetKg, name }: Props) {
  const [pos, setPos] = useState<Pos | null>(null);
  const [hidden, setHidden] = useState(false);
  const [say, setSay] = useState<{ k: number; text: string } | null>(null);
  const [hop, setHop] = useState<{ k: number; kind: "hop" | "spin" } | null>(null);
  const [hearts, setHearts] = useState<{ k: number; dx: number }[]>([]);
  const [panel, setPanel] = useState(false);
  const [view, setView] = useState<"now" | "target" | "ideal">("now");
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean; t: number; long?: ReturnType<typeof setTimeout> } | null>(null);
  const taps = useRef<number[]>([]);
  const lastLine = useRef(-1);

  // Ambil posisi & status dari HP (hanya di browser).
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(KEY_POS) || "null") as Pos | null;
        setPos(clamp(saved ?? defaultPos()));
        setHidden(sessionStorage.getItem(KEY_HIDE) === "1");
      } catch {
        setPos(defaultPos());
      }
    }, 0);
    const onResize = () => setPos((p) => (p ? clamp(p) : p));
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(id);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const views = [
    { key: "now" as const, label: "Sekarang", kg },
    ...(targetKg != null && targetKg < kg ? [{ key: "target" as const, label: "Target", kg: targetKg }] : []),
    ...(weightAtBmi(IDEAL_BMI, heightCm) < kg - 0.5 ? [{ key: "ideal" as const, label: "Ideal", kg: weightAtBmi(IDEAL_BMI, heightCm) }] : []),
  ];
  const shown = views.find((v) => v.key === view) ?? views[0];
  const b = bmi(shown.kg, heightCm);
  const cat = bmiCat(b);
  const f = useTween(fatness(b));

  const bNow = bmi(kg, heightCm);
  const catNow = bmiCat(bNow);
  const idx = BMI_CATS.indexOf(catNow);
  const lighter = bNow >= 23 && idx > 0 ? BMI_CATS[idx - 1] : null;
  const toNext = lighter ? Math.max(0.1, kg - weightAtBmi(catNow.min - 0.05, heightCm)) : 0;
  const first = name.split(" ")[0];

  const lines = useCallback(() => {
    const base = ["Meong! 😺", "Purr~ 💕", `Hai ${first}! 👋`, "Elus lagi dong 😻", "Udah minum air belum? 💧", "Timbang tiap pagi ya ⚖️", "Protein dulu, baru karbo 🍗"];
    if (bNow >= 25)
      return [...base, "Hah.. hah.. capek 😮‍💨", "Oyen pengen diet bareng kamu 🥗", lighter ? `Turun ${nf(toNext)} kg lagi, Oyen jadi ${lighter.label}!` : "", "Jalan kaki bareng yuk 🚶"].filter(Boolean);
    if (bNow >= 23) return [...base, "Dikit lagi Oyen langsing! 💪", lighter ? `${nf(toNext)} kg lagi ke ${lighter.label}` : ""].filter(Boolean);
    if (bNow < 18.5) return [...base, "Laper.. 🥺", "Makan yang bergizi ya 🍚"];
    return [...base, "Oyen sehat & lincah! 🐾", "Pertahankan ya! 🏆"];
  }, [bNow, first, lighter, toNext]);

  function react() {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1800), now];
    const k = now;
    setHearts((h) => [...h, { k, dx: Math.round(Math.random() * 40 - 20) }]);
    setTimeout(() => setHearts((h) => h.filter((x) => x.k !== k)), 1100);
    if (navigator.vibrate) navigator.vibrate(10);
    if (taps.current.length >= 5) {
      taps.current = [];
      setHop({ k, kind: "spin" });
      setSay({ k, text: "Aduh geli! 😹 Udahan!" });
      return;
    }
    const all = lines();
    let i = Math.floor(Math.random() * all.length);
    if (i === lastLine.current) i = (i + 1) % all.length;
    lastLine.current = i;
    setHop({ k, kind: "hop" });
    setSay({ k, text: all[i] });
  }

  // Sembunyikan balon kata setelah beberapa detik.
  useEffect(() => {
    if (!say) return;
    const id = setTimeout(() => setSay((s) => (s?.k === say.k ? null : s)), 2600);
    return () => clearTimeout(id);
  }, [say]);

  function onDown(e: React.PointerEvent) {
    if (!pos) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const d = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false, t: Date.now() } as NonNullable<typeof drag.current>;
    d.long = setTimeout(() => {
      if (!d.moved) {
        d.moved = true; // jangan dihitung ketukan
        setPanel(true);
        setSay(null);
        if (navigator.vibrate) navigator.vibrate(25);
      }
    }, 550);
    drag.current = d;
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) > 8) {
      d.moved = true;
      clearTimeout(d.long);
      closePanel();
    }
    if (d.moved && Date.now() - d.t > 0 && Math.hypot(dx, dy) > 8) setPos(clamp({ x: d.ox + dx, y: d.oy + dy }));
  }
  function onUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    clearTimeout(d.long);
    if (!d.moved) react();
    else if (pos) localStorage.setItem(KEY_POS, JSON.stringify(pos));
  }

  /** Tutup detail: Oyen kembali ke badan sekarang. */
  function closePanel() {
    setPanel(false);
    setView("now");
  }

  function hide() {
    sessionStorage.setItem(KEY_HIDE, "1");
    setHidden(true);
    closePanel();
  }
  function unhide() {
    sessionStorage.removeItem(KEY_HIDE);
    setHidden(false);
  }

  if (!pos) return null;

  if (hidden)
    return (
      <button
        type="button"
        onClick={unhide}
        aria-label="Munculkan si Oyen"
        className="fixed right-0 z-40 flex h-10 w-7 items-center justify-center rounded-l-xl bg-orange-400 text-white shadow-lg md:bottom-6"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)" }}
      >
        <PawPrint className="size-4" />
      </button>
    );

  const leftSide = pos.x < window.innerWidth / 2;
  const above = pos.y > 260;

  return (
    <>
      {panel && <div className="fixed inset-0 z-40" onClick={closePanel} aria-hidden />}
      <div className="fixed z-50" style={{ left: pos.x, top: pos.y, width: SIZE, height: SIZE }}>
        {/* Balon kata */}
        {say && !panel && (
          <div
            key={say.k}
            className={`cat-say pointer-events-none absolute w-max max-w-[210px] rounded-2xl bg-white px-3 py-2 text-xs font-bold leading-snug text-slate-800 shadow-lg ring-1 ring-black/5 ${
              above ? "bottom-full mb-1" : "top-full mt-1"
            } ${leftSide ? "left-2" : "right-2"}`}
          >
            {say.text}
          </div>
        )}

        {/* Detail (tahan Oyen) */}
        {panel && (
          <div
            className={`page-enter absolute w-[250px] space-y-2 rounded-3xl border border-slate-200 bg-white p-3.5 text-slate-800 shadow-2xl dark:border-white/10 dark:bg-navy-850 dark:text-slate-100 ${
              above ? "bottom-full mb-2" : "top-full mt-2"
            } ${leftSide ? "left-0" : "right-0"}`}
          >
            <div className="flex items-center justify-between">
              <b className="flex items-center gap-1.5 text-sm">
                <PawPrint className="size-4 text-orange-500" /> Si Oyen
              </b>
              <button type="button" onClick={closePanel} aria-label="Tutup" className="muted -m-1 p-1">
                <X className="size-4" />
              </button>
            </div>
            <p className="flex flex-wrap items-center gap-1.5 text-sm">
              BMI <b className="tabular-nums">{nf(b)}</b>
              <span className="chip" style={{ background: `${cat.color}22`, color: cat.color }}>
                {cat.label}
              </span>
            </p>
            <p className="muted text-xs leading-snug">
              {shown.key === "target"
                ? `Begini Oyen kalau kamu sampai target ${nf(shown.kg)} kg.`
                : shown.key === "ideal"
                  ? `Oyen langsing di berat ideal ${nf(shown.kg)} kg (BMI ${nf(IDEAL_BMI)}).`
                  : bNow < 18.5
                    ? "Oyen kekurusan. Kasih makan bergizi & protein cukup ya."
                    : bNow < 23
                      ? "Oyen sehat & lincah. Pertahankan!"
                      : `Badan Oyen ngikutin BMI kamu. Turun ${nf(toNext)} kg lagi biar dia masuk "${lighter?.label}".`}
            </p>
            {views.length > 1 && (
              <div className="flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold dark:bg-white/5">
                {views.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setView(v.key)}
                    className={`flex-1 rounded-lg py-1.5 transition ${shown.key === v.key ? "bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white" : "text-slate-500"}`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            )}
            <p className="muted text-[10px]">Ketuk = sapa · ketuk cepat = gelitik · geser = pindah</p>
            <button type="button" onClick={hide} className="muted text-[11px] underline">
              Sembunyikan dulu (muncul lagi saat aplikasi dibuka)
            </button>
          </div>
        )}

        {/* Tombol silang: sembunyikan sementara kalau menghalangi */}
        {!panel && (
          <button
            type="button"
            onClick={hide}
            aria-label="Sembunyikan si Oyen sementara"
            className="absolute -right-1 -top-1 z-10 flex size-6 items-center justify-center rounded-full bg-slate-800/80 text-white shadow ring-2 ring-white/80 dark:bg-white/85 dark:text-slate-800 dark:ring-navy-900/80"
          >
            <X className="size-3.5" strokeWidth={3} />
          </button>
        )}

        {/* Hati saat disentuh */}
        {hearts.map((h) => (
          <span
            key={h.k}
            className="pointer-events-none absolute left-1/2 top-2 text-lg"
            style={{ animation: "gb-float-up 1s ease-out both", marginLeft: h.dx }}
            aria-hidden
          >
            {bNow >= 25 ? "💦" : "💕"}
          </span>
        ))}

        <button
          type="button"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              react();
            }
          }}
          aria-label={`Si Oyen, BMI ${nf(bNow)}. Ketuk untuk menyapa, tahan untuk detail.`}
          className="oyen-float h-full w-full touch-none select-none [-webkit-touch-callout:none]"
        >
          <div key={hop?.k ?? 0} className={hop ? (hop.kind === "spin" ? "oyen-spin h-full w-full" : "cat-hop h-full w-full") : "h-full w-full"}>
            <CatSvg f={f} />
          </div>
        </button>
      </div>
    </>
  );
}
