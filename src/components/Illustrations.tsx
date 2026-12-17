/* Ilustrasi SVG ringan (tanpa file gambar), mengikuti warna logo. */

/** Figur tubuh sederhana; `w` = lebar badan (0 kurus … 4 obesitas II). */
export function BodyFigure({ w, active, color }: { w: number; active?: boolean; color: string }) {
  const tw = 14 + w * 5; // lebar torso
  const cx = 30;
  const fill = active ? color : "var(--chart-grid)";
  return (
    <svg viewBox="0 0 60 110" className="h-full w-full" aria-hidden>
      <circle cx={cx} cy={14} r={9} fill={fill} />
      {/* lengan */}
      <rect x={cx - tw / 2 - 7} y={28} width={6} height={34} rx={3} fill={fill} opacity={0.85} />
      <rect x={cx + tw / 2 + 1} y={28} width={6} height={34} rx={3} fill={fill} opacity={0.85} />
      {/* badan */}
      <path
        d={`M${cx - tw / 2},30 Q${cx - tw / 2 - w * 1.5},50 ${cx - tw / 2 + 1},66 L${cx + tw / 2 - 1},66 Q${cx + tw / 2 + w * 1.5},50 ${cx + tw / 2},30 Q${cx},25 ${cx - tw / 2},30 Z`}
        fill={fill}
      />
      {/* kaki */}
      <rect x={cx - tw / 2 + 2} y={64} width={tw / 2 - 3} height={40} rx={4} fill={fill} />
      <rect x={cx + 1} y={64} width={tw / 2 - 3} height={40} rx={4} fill={fill} />
    </svg>
  );
}

/** Ilustrasi hero kalkulator: timbangan, pita ukur, dan hati. */
export function CalcHeroArt() {
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="ch-a" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2fd3a5" />
          <stop offset="1" stopColor="#2f80ed" />
        </linearGradient>
      </defs>
      <ellipse cx={80} cy={108} rx={62} ry={7} fill="rgba(0,0,0,0.25)" />
      {/* timbangan */}
      <rect x={30} y={52} width={100} height={52} rx={16} fill="#eaf2ff" />
      <rect x={30} y={52} width={100} height={52} rx={16} fill="url(#ch-a)" opacity={0.18} />
      <rect x={52} y={62} width={56} height={22} rx={7} fill="#0b1a30" />
      <text x={80} y={78} textAnchor="middle" fontSize={12} fontWeight={800} fill="#2fd3a5" fontFamily="ui-monospace,monospace">BMI</text>
      <circle cx={46} cy={94} r={3} fill="#2f80ed" opacity={0.5} />
      <circle cx={114} cy={94} r={3} fill="#2f80ed" opacity={0.5} />
      {/* pita ukur */}
      <path d="M8,40 C40,20 70,58 104,30 S150,18 154,34" fill="none" stroke="#f2a600" strokeWidth={7} strokeLinecap="round" />
      {[18, 32, 46, 60, 74, 88, 102, 116, 130, 144].map((x, i) => (
        <line key={x} x1={x} x2={x} y1={i % 2 ? 31 : 29} y2={i % 2 ? 35 : 37} stroke="#7a5200" strokeWidth={1} opacity={0.6} transform={`translate(0 ${Math.sin(i / 1.4) * 7})`} />
      ))}
      {/* hati */}
      <path d="M134,62 c-6,-8 -18,-3 -14,7 c2,5 9,9 14,13 c5,-4 12,-8 14,-13 c4,-10 -8,-15 -14,-7 z" fill="#ef4444" />
      <path d="M124,71 h5 l2,-4 l3,8 l2,-4 h6" fill="none" stroke="white" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Ikon besar piring makan untuk tab kalori. */
export function PlateArt() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      <ellipse cx={60} cy={82} rx={42} ry={5} fill="rgba(0,0,0,0.15)" />
      <circle cx={60} cy={45} r={36} fill="#f1f5f9" />
      <circle cx={60} cy={45} r={28} fill="white" stroke="#e2e8f0" />
      <path d="M60,45 L60,17 A28,28 0 0 1 86,36 Z" fill="#10b981" />
      <path d="M60,45 L86,36 A28,28 0 0 1 70,71 Z" fill="#f97316" />
      <path d="M60,45 L70,71 A28,28 0 0 1 34,55 Z" fill="#2f80ed" />
      <path d="M60,45 L34,55 A28,28 0 0 1 60,17 Z" fill="#eab308" />
      <rect x={8} y={14} width={4} height={60} rx={2} fill="#94a3b8" />
      <rect x={106} y={14} width={4} height={60} rx={2} fill="#94a3b8" />
      <path d="M104,14 v18 a4,4 0 0 0 8,0 v-18" fill="none" stroke="#94a3b8" strokeWidth={2} />
    </svg>
  );
}

/** Ilustrasi jantung berdetak untuk tab zona. */
export function HeartArt() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      <path d="M60,80 C30,60 12,44 16,26 C20,8 44,6 60,24 C76,6 100,8 104,26 C108,44 90,60 60,80 Z" fill="#ef4444" />
      <path d="M60,80 C30,60 12,44 16,26 C20,8 44,6 60,24" fill="white" opacity={0.12} />
      <path d="M8,48 H40 L48,32 L58,64 L66,40 L72,48 H112" fill="none" stroke="white" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
