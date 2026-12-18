"use client";

import { useEffect, useRef, useState } from "react";

/** Interpolasi angka & warna. */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], t))).join(",")})`;
};
const ease = (t: number) => 1 - (1 - t) ** 3;

/** Titik & arah pada kurva bezier kubik (untuk menempel daun di batang). */
function bez(p: number[][], u: number) {
  const m = 1 - u;
  const pt = [0, 1].map((k) => m ** 3 * p[0][k] + 3 * m * m * u * p[1][k] + 3 * m * u * u * p[2][k] + u ** 3 * p[3][k]);
  const d = [0, 1].map((k) => 3 * m * m * (p[1][k] - p[0][k]) + 6 * m * u * (p[2][k] - p[1][k]) + 3 * u * u * (p[3][k] - p[2][k]));
  return { x: pt[0], y: pt[1], ang: (Math.atan2(d[1], d[0]) * 180) / Math.PI };
}

/** Nilai yang bergerak halus ke target (animasi layu → segar). */
function useTween(target: number, ms = 1100) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  const cur = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    from.current = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = reduce ? 1 : Math.min(1, (now - t0) / ms);
      cur.current = lerp(from.current, target, ease(k));
      setV(cur.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

const LEAF = "M0,0 C9,-13 33,-14 46,0 C33,11 9,11 0,0Z";

/**
 * Bunga matahari di pot. `progress` 0..1 = air yang sudah diminum dibanding target:
 * 0 = layu (batang melengkung, kepala menunduk, warna kusam), 1 = mekar segar.
 * `watering` = tampilkan gembor yang sedang menyiram.
 */
export default function Sunflower({ progress, watering }: { progress: number; watering: boolean }) {
  const t = useTween(Math.max(0, Math.min(1, progress)));
  const full = progress >= 1;

  // Batang: dari pot ke kepala bunga.
  const base = [120, 236];
  const head = [lerp(176, 120, t), lerp(150, 86, t)];
  const stem = [base, [lerp(114, 120, t), lerp(165, 190, t)], [lerp(150, 120, t), lerp(84, 130, t)], head];
  const path = `M${base.join(",")} C${stem[1].join(",")} ${stem[2].join(",")} ${head.join(",")}`;

  const green = mix("#9a9446", "#22a34a", t);
  const greenDark = mix("#7d7438", "#15803d", t);
  const petal = mix("#bf9a55", "#fcd34d", t);
  const petalIn = mix("#a77b3e", "#f59e0b", t);
  const disk = mix("#6b4a2b", "#4a2c12", t);
  const soil = mix("#b08a5c", "#4b2e1b", t);

  // Kepala: saat layu menunduk ke samping & terlihat dari samping (pipih).
  const headRot = lerp(112, 0, t);
  const headSquash = lerp(0.42, 1, t);
  const headScale = lerp(0.78, 1, t);
  const petalLen = lerp(0.72, 1, t);

  const leaves = [
    { u: 0.34, side: -1 },
    { u: 0.55, side: 1 },
    { u: 0.22, side: 1 },
  ];

  const mood = lerp(-5, 6, t); // lengkung mulut: cemberut → senyum

  return (
    <svg viewBox="0 0 240 300" className="h-full w-full overflow-visible" role="img" aria-label={full ? "Bunga matahari mekar segar" : "Bunga matahari masih layu, perlu disiram"}>
      <defs>
        <radialGradient id="sf-pot" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#f08c5a" />
          <stop offset="0.6" stopColor="#d1612f" />
          <stop offset="1" stopColor="#9c3f19" />
        </radialGradient>
        <radialGradient id="sf-disk" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor={mix("#8a6440", "#7a4a1d", t)} />
          <stop offset="1" stopColor={disk} />
        </radialGradient>
        <radialGradient id="sf-glow">
          <stop offset="0" stopColor="#fde68a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sf-water" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>

      {/* Cahaya matahari di belakang saat mekar */}
      <circle cx="120" cy="86" r="78" fill="url(#sf-glow)" opacity={Math.max(0, (t - 0.6) / 0.4)} className={full ? "sf-pulse" : undefined} />

      {/* Tanaman (bergoyang pelan saat segar) */}
      <g className={full ? "sf-sway" : undefined} style={{ transformOrigin: "120px 236px" }}>
        <path d={path} fill="none" stroke={greenDark} strokeWidth="9" strokeLinecap="round" />
        <path d={path} fill="none" stroke={green} strokeWidth="6" strokeLinecap="round" />

        {leaves.map((l, i) => {
          const p = bez(stem, l.u);
          // segar: daun naik ±35°; layu: daun menggantung
          const up = l.side < 0 ? 180 + 35 : -35;
          const down = l.side < 0 ? 180 - 70 : 70;
          const a = lerp(down, up, t);
          return (
            <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${a}) scale(${lerp(0.75, 1, t) * (i === 2 ? 0.8 : 1)})`}>
              <path d={LEAF} fill={green} stroke={greenDark} strokeWidth="1.5" />
              <path d="M2,0 C14,-2 30,-2 42,0" fill="none" stroke={greenDark} strokeWidth="1.2" opacity="0.7" />
            </g>
          );
        })}

        {/* Kepala bunga */}
        <g transform={`translate(${head[0]} ${head[1]}) rotate(${headRot}) scale(${headSquash * headScale} ${headScale})`}>
          {Array.from({ length: 16 }, (_, i) => (
            <ellipse key={`o${i}`} cx="0" cy={-36 * petalLen} rx="9" ry={21 * petalLen} fill={petal} stroke={petalIn} strokeWidth="1" transform={`rotate(${i * 22.5})`} />
          ))}
          {Array.from({ length: 16 }, (_, i) => (
            <ellipse key={`i${i}`} cx="0" cy={-30 * petalLen} rx="7" ry={15 * petalLen} fill={petalIn} transform={`rotate(${i * 22.5 + 11.25})`} />
          ))}
          <circle r="25" fill="url(#sf-disk)" />
          {/* biji */}
          {Array.from({ length: 22 }, (_, i) => {
            const r = 4 + (i % 5) * 4;
            const a = i * 137.5;
            return <circle key={i} cx={r * Math.cos((a * Math.PI) / 180)} cy={r * Math.sin((a * Math.PI) / 180)} r="1.5" fill="#2b1808" opacity="0.45" />;
          })}
          {/* wajah */}
          <g fill="#2b1808">
            <ellipse cx="-8" cy="-4" rx="2.6" ry={lerp(1.2, 3.4, t)} />
            <ellipse cx="8" cy="-4" rx="2.6" ry={lerp(1.2, 3.4, t)} />
            <circle cx="-7" cy="-5.5" r="0.9" fill="#fff" opacity={t} />
            <circle cx="9" cy="-5.5" r="0.9" fill="#fff" opacity={t} />
          </g>
          <path d={`M-7,7 Q0,${7 + mood} 7,7`} fill="none" stroke="#2b1808" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="-14" cy="4" rx="4" ry="2.4" fill="#fb7185" opacity={Math.max(0, t - 0.5)} />
          <ellipse cx="14" cy="4" rx="4" ry="2.4" fill="#fb7185" opacity={Math.max(0, t - 0.5)} />
        </g>
      </g>

      {/* Pot */}
      <ellipse cx="120" cy="292" rx="58" ry="6" fill="#000" opacity="0.12" />
      <path d="M72,246 L168,246 L156,290 Q120,296 84,290 Z" fill="url(#sf-pot)" />
      <rect x="64" y="230" width="112" height="20" rx="7" fill="#e0703d" />
      <rect x="64" y="230" width="112" height="6" rx="3" fill="#f59e6b" opacity="0.7" />
      <ellipse cx="120" cy="233" rx="50" ry="5" fill={soil} />

      {/* Gembor menyiram */}
      {watering && (
        <g>
          <g className="sf-can">
            <g transform="translate(-14 122) rotate(-24 40 30)">
              <path d="M70,18 L104,6 L106,12 L74,28 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" strokeLinejoin="round" />
              <rect x="104" y="3" width="8" height="12" rx="2" transform="rotate(-20 108 9)" fill="#0284c7" />
              <rect x="14" y="14" width="60" height="44" rx="10" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
              <rect x="20" y="20" width="14" height="30" rx="6" fill="#bae6fd" opacity="0.7" />
              <path d="M24,14 Q44,-10 64,14" fill="none" stroke="#0284c7" strokeWidth="5" strokeLinecap="round" />
            </g>
          </g>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <ellipse
              key={i}
              cx={84 + (i % 3) * 4}
              cy="160"
              rx="2.2"
              ry="4"
              fill="url(#sf-water)"
              className="sf-drop"
              style={{ animationDelay: `${0.25 + i * 0.12}s` }}
            />
          ))}
        </g>
      )}

      {/* Kilau saat target tercapai */}
      {full &&
        [
          [50, 60, 0],
          [190, 40, 0.6],
          [200, 130, 1.2],
          [42, 140, 1.8],
        ].map(([x, y, dl]) => (
          <path
            key={`${x}${y}`}
            d={`M${x},${y - 8} L${x + 2},${y - 2} L${x + 8},${y} L${x + 2},${y + 2} L${x},${y + 8} L${x - 2},${y + 2} L${x - 8},${y} L${x - 2},${y - 2}Z`}
            fill="#fde047"
            className="sf-twinkle"
            style={{ animationDelay: `${dl}s` }}
          />
        ))}
    </svg>
  );
}
