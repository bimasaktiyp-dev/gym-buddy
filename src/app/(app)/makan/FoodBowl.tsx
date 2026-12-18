"use client";

import { useEffect, useRef, useState } from "react";

type Item = { id: number; emoji: string; kcal: number };
const nf = (n: number) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: 0 });
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Tumpukan naik halus mengikuti kalori. */
function useTween(target: number, ms = 900) {
  const [v, setV] = useState(0);
  const cur = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = reduce ? 1 : Math.min(1, (now - t0) / ms);
      cur.current = lerp(from, target, 1 - (1 - k) ** 3);
      setV(cur.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

// Tempat emoji di atas tumpukan (x relatif tengah, urutan isi dari tengah ke pinggir)
const SPOTS = [0, -32, 32, -58, 58, -16, 16, -44, 44];

/**
 * Mangkok makanan hari ini: makanan yang dicatat "jatuh" ke mangkok, tumpukannya naik
 * mengikuti kalori dibanding target. Lewat target = tumpah & wajah mangkok pusing.
 */
export default function FoodBowl({
  items,
  total,
  target,
}: {
  items: Item[];
  total: number;
  target: number;
}) {
  const ratio = total / Math.max(1, target);
  const fill = useTween(Math.min(ratio, 1.2));
  const over = ratio > 1;
  const seen = useRef<Set<number> | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [offscreen, setOffscreen] = useState(false);

  // Mangkok tidak kelihatan (lagi di kotak tambah, di bawah)? Tampilkan mangkok mini melayang.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setOffscreen(!e.isIntersecting),
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [fresh, setFresh] = useState<{
    ids: Set<number>;
    k: number;
    kcal: number;
    emoji: string[];
  } | null>(null);

  // Deteksi makanan baru (setelah tambah) → animasi jatuh + "+kcal"
  useEffect(() => {
    const ids = new Set(items.map((i) => i.id));
    const prev = seen.current;
    seen.current = ids;
    if (!prev) return; // muat pertama: semua jatuh berurutan lewat CSS delay
    const added = items.filter((i) => !prev.has(i.id));
    if (!added.length) return;
    const id = setTimeout(
      () =>
        setFresh({
          ids: new Set(added.map((a) => a.id)),
          k: Date.now(),
          kcal: added.reduce((a, b) => a + b.kcal, 0),
          emoji: added.map((a) => a.emoji).slice(0, 3),
        }),
      0,
    );
    if (navigator.vibrate) navigator.vibrate(15);
    return () => clearTimeout(id);
  }, [items]);
  useEffect(() => {
    if (!fresh) return;
    const id = setTimeout(() => setFresh(null), 1600);
    return () => clearTimeout(id);
  }, [fresh]);

  // Geometri: mulut mangkok di y=86, tumpukan naik sampai ±34 px di atas mulut.
  const rimY = 86;
  const heapTop = rimY + 22 - fill * 56; // 0 → di dalam mangkok, 1 → menggunung
  const shown = items.slice(-SPOTS.length);
  const yOn = (dx: number) =>
    heapTop + (dx / 62) ** 2 * Math.max(6, rimY + 4 - heapTop) - 8;

  const face =
    items.length === 0
      ? "lapar"
      : over
        ? "pusing"
        : ratio >= 0.85
          ? "kenyang"
          : "senang";
  const heap = over ? ["#fdba74", "#ea580c"] : ["#fde68a", "#f59e0b"];

  return (
    <div ref={box} className="relative h-[132px] w-[150px] shrink-0">
      <svg
        viewBox="0 0 200 176"
        className={`h-full w-full overflow-visible ${fresh ? "bowl-wobble" : ""}`}
        key={`bowl-${fresh?.k ?? 0}`}
        aria-hidden
      >
        <defs>
          <linearGradient id="bw-body" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#dbe4f0" />
          </linearGradient>
          <radialGradient id="bw-heap" cx="45%" cy="25%" r="80%">
            <stop offset="0" stopColor={heap[0]} />
            <stop offset="1" stopColor={heap[1]} />
          </radialGradient>
          <clipPath id="bw-in">
            {/* semua di atas mulut mangkok + bagian dalam mangkok */}
            <path
              d={`M0,-40 H200 V${rimY} H0 Z M10,${rimY} Q12,152 100,156 Q188,152 190,${rimY} Z`}
            />
          </clipPath>
        </defs>

        {/* uap panas */}
        {items.length > 0 &&
          [70, 100, 130].map((x, i) => (
            <path
              key={x}
              d={`M${x},${heapTop - 4} q-8,-12 0,-22 q8,-10 0,-22`}
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              className="bowl-steam text-slate-300 dark:text-white/30"
              style={{ animationDelay: `${i * 0.7}s` }}
            />
          ))}

        {/* bayangan */}
        <ellipse cx="100" cy="166" rx="62" ry="7" fill="#000" opacity="0.15" />
        {/* bagian dalam mangkok */}
        <ellipse
          cx="100"
          cy={rimY}
          rx="90"
          ry="20"
          fill="#94a3b8"
          opacity="0.55"
        />

        {/* tumpukan makanan */}
        {fill > 0.01 && (
          <g clipPath="url(#bw-in)">
            <ellipse
              cx="100"
              cy={rimY + 30}
              rx="92"
              ry={Math.max(4, rimY + 30 - heapTop)}
              fill="url(#bw-heap)"
            />
            {/* butiran */}
            {Array.from({ length: 14 }, (_, i) => (
              <ellipse
                key={i}
                cx={34 + ((i * 37) % 132)}
                cy={yOn(((i * 37) % 132) - 66) + 12 + (i % 3) * 5}
                rx="3"
                ry="1.8"
                fill="#fff"
                opacity="0.35"
              />
            ))}
          </g>
        )}
        {/* tumpah saat lewat target */}
        {over && (
          <g className="bowl-spill">
            <ellipse
              cx="22"
              cy="150"
              rx="12"
              ry="5"
              fill="#ea580c"
              opacity="0.8"
            />
            <ellipse
              cx="182"
              cy="156"
              rx="9"
              ry="4"
              fill="#ea580c"
              opacity="0.8"
            />
            <circle cx="40" cy="160" r="3" fill="#f59e0b" />
            <circle cx="166" cy="163" r="2.5" fill="#f59e0b" />
          </g>
        )}

        {/* makanan (emoji) di atas tumpukan */}
        {shown.map((it, i) => {
          const dx = SPOTS[i];
          const isFresh = fresh?.ids.has(it.id);
          return (
            <text
              key={it.id}
              x={100 + dx}
              y={Math.min(yOn(dx) + 12, rimY + 10)}
              textAnchor="middle"
              fontSize="34"
              className={isFresh ? "bowl-drop" : "bowl-drop-soft"}
              style={{ animationDelay: isFresh ? "0s" : `${i * 0.08}s` }}
            >
              {it.emoji}
            </text>
          );
        })}

        {/* badan mangkok (depan) */}
        <path
          d={`M10,${rimY} Q12,152 100,156 Q188,152 190,${rimY} A90,20 0 0 1 10,${rimY} Z`}
          fill="url(#bw-body)"
        />
        <path
          d={`M10,${rimY} A90,20 0 0 0 190,${rimY}`}
          fill="none"
          stroke="#c7d2e0"
          strokeWidth="3"
        />
        <path
          d={`M22,${rimY + 26} Q100,${rimY + 44} 178,${rimY + 26}`}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d={`M28,${rimY + 36} Q100,${rimY + 52} 172,${rimY + 36}`}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2"
          strokeDasharray="2 7"
          strokeLinecap="round"
          opacity="0.7"
        />
        <ellipse
          cx="46"
          cy={rimY + 18}
          rx="10"
          ry="18"
          fill="#fff"
          opacity="0.6"
          transform={`rotate(20 46 ${rimY + 18})`}
        />
        <rect x="70" y="154" width="60" height="9" rx="4" fill="#c7d2e0" />

        {/* wajah mangkok */}
        <g
          transform={`translate(100 ${rimY + 62})`}
          stroke="#334155"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        >
          {face === "pusing" ? (
            <>
              <path d="M-26,-8 l8,8 M-18,-8 l-8,8 M18,-8 l8,8 M26,-8 l-8,8" />
              <path d="M-9,8 q4,-5 9,0 q5,5 9,0" />
            </>
          ) : face === "kenyang" ? (
            <>
              <path d="M-27,-3 q5,-7 10,0 M17,-3 q5,-7 10,0" />
              <path d="M-9,5 q9,9 18,0" />
            </>
          ) : face === "lapar" ? (
            <>
              <circle cx="-22" cy="-4" r="2.6" fill="#334155" stroke="none" />
              <circle cx="22" cy="-4" r="2.6" fill="#334155" stroke="none" />
              <ellipse
                cx="0"
                cy="7"
                rx="5"
                ry="6"
                fill="#334155"
                stroke="none"
              />
            </>
          ) : (
            <>
              <circle cx="-22" cy="-4" r="2.8" fill="#334155" stroke="none" />
              <circle cx="22" cy="-4" r="2.8" fill="#334155" stroke="none" />
              <path d="M-9,4 q9,9 18,0" />
            </>
          )}
          <ellipse
            cx="-34"
            cy="5"
            rx="6"
            ry="3.5"
            fill="#fb7185"
            opacity="0.45"
            stroke="none"
          />
          <ellipse
            cx="34"
            cy="5"
            rx="6"
            ry="3.5"
            fill="#fb7185"
            opacity="0.45"
            stroke="none"
          />
        </g>
      </svg>

      {fresh && (
        <span
          key={`kcal-${fresh.k}`}
          className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 text-base font-extrabold text-orange-500 drop-shadow"
          style={{ animation: "gb-float-up 1.3s ease-out both" }}
        >
          +{nf(fresh.kcal)} kcal
        </span>
      )}

      {fresh && offscreen && (
        <div
          key={`t${fresh.k}`}
          role="status"
          className="bowl-toast pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+64px)] z-40 flex items-center gap-2 rounded-full bg-white/95 py-1.5 pl-2 pr-4 shadow-lg ring-1 ring-black/5 backdrop-blur dark:bg-navy-900/95 dark:ring-white/10"
        >
          <span className="relative flex size-9 items-end justify-center">
            <span className="absolute inset-x-0 top-0 flex justify-center gap-0.5 text-base">
              {fresh.emoji.map((e, i) => (
                <span
                  key={i}
                  className="bowl-toast-drop"
                  style={{ animationDelay: `${i * 0.12}s` }}
                >
                  {e}
                </span>
              ))}
            </span>
            <span className="text-2xl leading-none">🥣</span>
          </span>
          <span className="text-sm font-semibold">
            Masuk mangkok{" "}
            <b className="tabular-nums text-orange-500">
              +{nf(fresh.kcal)} kcal
            </b>
            <span className="muted block text-xs font-normal tabular-nums">
              {over
                ? `Lebih ${nf(total - target)} kcal 😵`
                : `Sisa ${nf(Math.max(0, target - total))} kcal`}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
