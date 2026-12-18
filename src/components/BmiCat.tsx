"use client";

import { useEffect, useRef, useState } from "react";
import { Cat } from "lucide-react";
import { BMI_CATS, bmi, bmiCat, weightAtBmi } from "@/lib/calc";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => 1 - (1 - t) ** 3;

/** BMI → seberapa gemuk si kucing (0 = kurus, 1 = obesitas berat). Titik-titiknya mengikuti kategori BMI Asia-Pasifik. */
const KNOTS: [number, number][] = [
  [16, 0],
  [18.5, 0.16],
  [21, 0.28],
  [23, 0.38],
  [25, 0.5],
  [30, 0.78],
  [36, 1],
];
function fatness(b: number) {
  if (b <= KNOTS[0][0]) return 0;
  for (let i = 1; i < KNOTS.length; i++) {
    const [x1, y1] = KNOTS[i];
    const [x0, y0] = KNOTS[i - 1];
    if (b <= x1) return lerp(y0, y1, (b - x0) / (x1 - x0));
  }
  return 1;
}

function useTween(target: number, ms = 1200) {
  const [v, setV] = useState(0.28);
  const cur = useRef(0.28);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = reduce ? 1 : Math.min(1, (now - t0) / ms);
      cur.current = lerp(from, target, ease(k));
      setV(cur.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

const GROUND = 192;

/** Kucing oranye (si Oyen) yang badannya mengikuti BMI. Tampilan 3D pakai bayangan & gradasi, tanpa WebGL. */
function CatSvg({ f }: { f: number }) {
  const bRx = lerp(38, 98, f);
  const bRy = lerp(50, 62, f);
  const bCy = GROUND - bRy;
  const hRx = lerp(38, 52, f);
  const hRy = lerp(33, 39, f);
  const hCx = 130;
  const hCy = bCy - bRy + lerp(14, 24, f);
  const cheek = lerp(0, 15, f);
  const eyeRy = lerp(9.5, 6.5, f);
  const eyeDx = hRx * 0.4;
  const tailW = lerp(9, 14, f);
  const tx = hCx + bRx * 0.82;
  const sad = f < 0.12;
  const heavy = f > 0.62;

  return (
    <svg viewBox="0 0 260 210" className="h-full w-full overflow-visible" aria-hidden>
      <defs>
        <radialGradient id="cat-fur" cx="36%" cy="28%" r="78%">
          <stop offset="0" stopColor="#ffd08f" />
          <stop offset="0.45" stopColor="#f7a046" />
          <stop offset="1" stopColor="#c4641c" />
        </radialGradient>
        <radialGradient id="cat-belly" cx="45%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff8ec" />
          <stop offset="1" stopColor="#f3d6ae" />
        </radialGradient>
        <radialGradient id="cat-eye" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#7c5a12" />
          <stop offset="0.5" stopColor="#3b2a07" />
          <stop offset="1" stopColor="#140d02" />
        </radialGradient>
        <filter id="cat-blur" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      {/* bayangan di lantai */}
      <ellipse cx="132" cy={GROUND + 4} rx={bRx + 18} ry="9" fill="#000" opacity="0.22" filter="url(#cat-blur)" />

      {/* ekor (bergoyang) */}
      <g className="cat-tail" style={{ ["--tt" as string]: heavy ? "2.6s" : "1.6s" }}>
        <path
          d={`M${tx - 6},${GROUND - 8} C${tx + 34},${GROUND - 4} ${tx + 44},${GROUND - 46} ${tx + 26},${GROUND - 70}`}
          fill="none"
          stroke="#c4641c"
          strokeWidth={tailW + 3}
          strokeLinecap="round"
        />
        <path
          d={`M${tx - 6},${GROUND - 8} C${tx + 34},${GROUND - 4} ${tx + 44},${GROUND - 46} ${tx + 26},${GROUND - 70}`}
          fill="none"
          stroke="#f7a046"
          strokeWidth={tailW}
          strokeLinecap="round"
        />
        <path d={`M${tx + 38},${GROUND - 36} l7,-3 M${tx + 33},${GROUND - 56} l7,-1`} stroke="#b45309" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      </g>

      {/* badan + kepala bernapas (gemuk: napas lebih berat) */}
      <g className="cat-breathe" style={{ ["--by" as string]: heavy ? "1.05" : "1.03", ["--bx" as string]: heavy ? "1.03" : "1.01", ["--bt" as string]: heavy ? "2.2s" : "3.2s" }}>
        {/* paha belakang */}
        {[-1, 1].map((s) => (
          <ellipse key={s} cx={hCx + s * bRx * 0.72} cy={GROUND - 16} rx={lerp(18, 30, f)} ry={lerp(17, 19, f)} fill="url(#cat-fur)" />
        ))}
        {/* badan */}
        <ellipse cx={hCx} cy={bCy} rx={bRx} ry={bRy} fill="url(#cat-fur)" />
        {/* belang punggung */}
        {[-1, 1].map((s) =>
          [0, 1].map((k) => (
            <path
              key={`${s}${k}`}
              d={`M${hCx + s * bRx * (0.88 - k * 0.12)},${bCy - bRy * (0.25 - k * 0.35)} q${-s * 12},6 ${-s * 18},18`}
              fill="none"
              stroke="#b45309"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.45"
            />
          )),
        )}
        {/* perut */}
        <ellipse cx={hCx} cy={bCy + bRy * 0.22} rx={bRx * lerp(0.5, 0.66, f)} ry={bRy * 0.7} fill="url(#cat-belly)" />
        {/* lipatan lemak */}
        {f > 0.5 && (
          <g fill="none" stroke="#d9a873" strokeWidth="2.5" strokeLinecap="round" opacity={Math.min(1, (f - 0.5) * 3)}>
            <path d={`M${hCx - bRx * 0.42},${bCy + bRy * 0.28} Q${hCx},${bCy + bRy * 0.42} ${hCx + bRx * 0.42},${bCy + bRy * 0.28}`} />
            {f > 0.75 && <path d={`M${hCx - bRx * 0.36},${bCy + bRy * 0.58} Q${hCx},${bCy + bRy * 0.72} ${hCx + bRx * 0.36},${bCy + bRy * 0.58}`} />}
          </g>
        )}
        {/* kaki depan */}
        {[-1, 1].map((s) => (
          <g key={s}>
            <ellipse cx={hCx + s * lerp(15, 26, f)} cy={GROUND - 7} rx={lerp(11, 13, f)} ry="8" fill="url(#cat-belly)" stroke="#e2bf8f" strokeWidth="1" />
            <path d={`M${hCx + s * lerp(15, 26, f) - 4},${GROUND - 3} v-4 M${hCx + s * lerp(15, 26, f) + 4},${GROUND - 3} v-4`} stroke="#d4a777" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        ))}

        {/* kepala */}
        <g>
          {/* telinga */}
          {[-1, 1].map((s) => (
            <g key={s}>
              <path
                d={`M${hCx + s * hRx * 0.82},${hCy - hRy * 0.35} L${hCx + s * hRx * 0.62},${hCy - hRy - 18} L${hCx + s * hRx * 0.12},${hCy - hRy * 0.88} Z`}
                fill="#f39a3f"
                stroke="#c4641c"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d={`M${hCx + s * hRx * 0.7},${hCy - hRy * 0.5} L${hCx + s * hRx * 0.6},${hCy - hRy - 8} L${hCx + s * hRx * 0.28},${hCy - hRy * 0.82} Z`} fill="#f9a8b8" />
            </g>
          ))}
          {/* pipi tembem */}
          {cheek > 1 &&
            [-1, 1].map((s) => <ellipse key={s} cx={hCx + s * (hRx - 6)} cy={hCy + hRy * 0.35} rx={cheek + 10} ry={cheek * 0.8 + 10} fill="url(#cat-fur)" />)}
          <ellipse cx={hCx} cy={hCy} rx={hRx} ry={hRy} fill="url(#cat-fur)" />
          {/* belang dahi */}
          <g stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" opacity="0.5">
            <path d={`M${hCx},${hCy - hRy + 4} v10`} />
            <path d={`M${hCx - 9},${hCy - hRy + 6} l2,8`} />
            <path d={`M${hCx + 9},${hCy - hRy + 6} l-2,8`} />
          </g>
          {/* moncong */}
          <ellipse cx={hCx} cy={hCy + hRy * 0.42} rx={lerp(16, 22, f)} ry={lerp(11, 13, f)} fill="url(#cat-belly)" />
          {/* kilau 3D */}
          <ellipse cx={hCx - hRx * 0.45} cy={hCy - hRy * 0.55} rx={hRx * 0.28} ry={hRy * 0.14} fill="#fff" opacity="0.35" transform={`rotate(-20 ${hCx - hRx * 0.45} ${hCy - hRy * 0.55})`} />

          {/* mata */}
          <g className="cat-blink">
            {[-1, 1].map((s) => (
              <g key={s}>
                <ellipse cx={hCx + s * eyeDx} cy={hCy - 3} rx="7.5" ry={eyeRy} fill="url(#cat-eye)" />
                <circle cx={hCx + s * eyeDx - 2.2} cy={hCy - 3 - eyeRy * 0.4} r="2.6" fill="#fff" />
                <circle cx={hCx + s * eyeDx + 2.4} cy={hCy - 1 + eyeRy * 0.25} r="1.1" fill="#fff" opacity="0.8" />
              </g>
            ))}
          </g>
          {/* kelopak berat saat obesitas */}
          {heavy &&
            [-1, 1].map((s) => (
              <path
                key={s}
                d={`M${hCx + s * eyeDx - 8},${hCy - 4} Q${hCx + s * eyeDx},${hCy - 3 - eyeRy - 4} ${hCx + s * eyeDx + 8},${hCy - 4}`}
                fill="#f39a3f"
                opacity={Math.min(1, (f - 0.62) * 4)}
              />
            ))}
          {/* alis sedih saat kurus */}
          {sad &&
            [-1, 1].map((s) => <path key={s} d={`M${hCx + s * (eyeDx + 6)},${hCy - 15} l${-s * 9},-4`} stroke="#7c3d0c" strokeWidth="2.2" strokeLinecap="round" />)}

          {/* hidung & mulut */}
          <path d={`M${hCx - 4.5},${hCy + 8} h9 l-4.5,5 Z`} fill="#f472b6" stroke="#db2777" strokeWidth="0.8" strokeLinejoin="round" />
          <path
            d={sad ? `M${hCx - 7},${hCy + 21} Q${hCx},${hCy + 15} ${hCx + 7},${hCy + 21}` : `M${hCx},${hCy + 13} q-3.5,5 -7.5,2 M${hCx},${hCy + 13} q3.5,5 7.5,2`}
            fill="none"
            stroke="#7c3d0c"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* pipi merona */}
          {[-1, 1].map((s) => (
            <ellipse key={s} cx={hCx + s * (eyeDx + 8)} cy={hCy + 9} rx="6" ry="3.5" fill="#fb7185" opacity="0.35" />
          ))}
          {/* kumis */}
          <g stroke="#fff7ed" strokeWidth="1.3" strokeLinecap="round" opacity="0.9">
            {[-1, 1].map((s) =>
              [-5, 0, 5].map((dy) => (
                <path key={`${s}${dy}`} d={`M${hCx + s * 15},${hCy + 11 + dy * 0.3} l${s * lerp(22, 30, f)},${dy}`} />
              )),
            )}
          </g>
        </g>
      </g>

      {/* keringat saat obesitas */}
      {heavy && (
        <path
          className="cat-sweat"
          d={`M${hCx + hRx + 6},${hCy - hRy * 0.6} q4,7 0,10 q-4,-3 0,-10Z`}
          fill="#7dd3fc"
          stroke="#38bdf8"
          strokeWidth="1"
        />
      )}
    </svg>
  );
}

type Props = {
  kg: number;
  heightCm: number;
  /** Berat target milestone (kalau ada & lebih ringan dari sekarang). */
  targetKg: number | null;
};

const SAY_NORMAL = ["Meong! 😺", "Purr~", "Sehat terus ya!"];
const IDEAL_BMI = 22.9;
const nf = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export default function BmiCat({ kg, heightCm, targetKg }: Props) {
  const views = [
    { key: "now", label: "Sekarang", kg },
    ...(targetKg != null && targetKg < kg ? [{ key: "target", label: "Target", kg: targetKg }] : []),
    ...(weightAtBmi(IDEAL_BMI, heightCm) < kg - 0.5 ? [{ key: "ideal", label: "Ideal", kg: weightAtBmi(IDEAL_BMI, heightCm) }] : []),
  ];
  const [viewKey, setView] = useState("now");
  const [hop, setHop] = useState(0);
  const view = views.find((v) => v.key === viewKey) ?? views[0];
  const b = bmi(view.kg, heightCm);
  const cat = bmiCat(b);
  const f = useTween(fatness(b));
  const say = b >= 25 ? "Hah.. hah.. capek 😮‍💨" : b < 18.5 ? "Laper.. 🥺" : SAY_NORMAL[hop % SAY_NORMAL.length];

  // Pesan untuk kondisi sekarang: berapa kg lagi ke kategori yang lebih ringan.
  const bNow = bmi(kg, heightCm);
  const catNow = bmiCat(bNow);
  const idx = BMI_CATS.indexOf(catNow);
  const lighter = bNow >= 23 && idx > 0 ? BMI_CATS[idx - 1] : null;
  const toNext = lighter ? Math.max(0.1, kg - weightAtBmi(catNow.min - 0.05, heightCm)) : 0;
  const msg =
    view.key === "target"
      ? `Begini Oyen kalau kamu sampai target ${nf(view.kg)} kg.`
      : view.key === "ideal"
        ? `Oyen langsing di berat ideal ${nf(view.kg)} kg (BMI ${IDEAL_BMI.toLocaleString("id-ID")}).`
        : bNow < 18.5
          ? "Oyen kekurusan. Kasih makan bergizi & protein cukup ya."
          : bNow < 23
            ? "Oyen sehat & lincah. Pertahankan!"
            : `Oyen lagi ${bNow >= 25 ? "kegendutan" : "agak gempal"}. Turun ${nf(toNext)} kg lagi biar dia masuk "${lighter!.label}".`;

  return (
    <div className="flex items-center gap-2 sm:gap-4">
      <button
        type="button"
        onClick={() => setHop((h) => h + 1)}
        className="relative -ml-2 h-[140px] w-[136px] shrink-0 sm:ml-0 sm:h-[170px] sm:w-[200px]"
        aria-label={`Si Oyen, kucing dengan BMI ${nf(b)}. Ketuk untuk menyapa.`}
      >
        <div key={hop} className={hop ? "cat-hop h-full w-full" : "h-full w-full"}>
          <CatSvg f={f} />
        </div>
        {hop > 0 && (
          <span key={`s${hop}`} className="cat-say pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-white px-2 py-1 text-[11px] font-bold text-slate-800 shadow">
            {say}
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1 space-y-2">
        <h2 className="card-title">
          <Cat className="size-4 text-orange-500" /> Si Oyen
        </h2>
        <p className="flex flex-wrap items-center gap-1.5 text-sm">
          BMI <b className="tabular-nums">{nf(b)}</b>
          <span className="chip" style={{ background: `${cat.color}22`, color: cat.color }}>
            {cat.label}
          </span>
        </p>
        <p className="muted text-xs leading-snug">{msg}</p>
        {views.length > 1 && (
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold dark:bg-white/5">
            {views.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setView(v.key)}
                className={`whitespace-nowrap rounded-lg px-1.5 py-1 transition sm:px-2.5 ${view.key === v.key ? "bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white" : "text-slate-500"}`}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
