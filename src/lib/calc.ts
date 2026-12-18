/* Rumus kalkulator (berjalan di browser, tidak ada yang dikirim ke server). */

export type BmiCat = { key: string; label: string; min: number; max: number; color: string; note: string };

/** Klasifikasi IMT Asia-Pasifik (WHO Expert Consultation, Lancet 2004). */
export const BMI_CATS: BmiCat[] = [
  { key: "kurus", label: "Kurus", min: 0, max: 18.5, color: "#3b82f6", note: "Di bawah normal. Fokus naikkan berat dengan protein cukup." },
  { key: "normal", label: "Normal", min: 18.5, max: 23, color: "#10b981", note: "Rentang sehat untuk orang Asia. Pertahankan!" },
  { key: "berisiko", label: "Berisiko", min: 23, max: 25, color: "#eab308", note: "Berat lebih. Risiko mulai naik, cegah bertambah." },
  { key: "obes1", label: "Obesitas I", min: 25, max: 30, color: "#f97316", note: "Turun 5–10% berat sudah memperbaiki gula darah & tekanan darah." },
  { key: "obes2", label: "Obesitas II", min: 30, max: 99, color: "#ef4444", note: "Prioritas turunkan berat bertahap, 0,5–1 kg per minggu." },
];

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;
export const bmiCat = (v: number) => BMI_CATS.find((c) => v < c.max) ?? BMI_CATS[BMI_CATS.length - 1];
/** Berat untuk IMT tertentu di tinggi ini. */
export const weightAtBmi = (b: number, cm: number) => b * (cm / 100) ** 2;

/** Berat badan ideal, rumus Broca yang dimodifikasi (Kemenkes RI).
 *  (TB − 100) − 10% pria / 15% wanita; pria < 160 cm dan wanita < 150 cm tidak dipotong. */
export function idealWeight(cm: number, sex: "L" | "P") {
  const base = cm - 100;
  if ((sex === "L" && cm < 160) || (sex === "P" && cm < 150)) return base;
  return base - base * (sex === "L" ? 0.1 : 0.15);
}

/** Target protein bawaan: 1,5 g × berat ideal (berat di BMI 22,9 = batas atas normal Asia-Pasifik),
 *  dibulatkan ke 5 g. Untuk orang dengan berat berlebih, protein dihitung dari berat ideal, bukan berat sekarang;
 *  1,5 g/kg cukup untuk menjaga otot selama defisit + latihan beban. */
export const autoProtein = (cm: number) => Math.round((1.5 * weightAtBmi(22.9, cm)) / 5) * 5;

/** BMR Mifflin-St Jeor (1990). */
export function bmr(kg: number, cm: number, age: number, sex: "L" | "P") {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === "L" ? 5 : -161);
}

export const ACTIVITY = [
  { f: 1.2, label: "Jarang gerak", desc: "Kerja duduk, hampir tidak olahraga" },
  { f: 1.375, label: "Ringan", desc: "Olahraga 1–3x seminggu" },
  { f: 1.55, label: "Sedang", desc: "Olahraga 3–5x seminggu" },
  { f: 1.725, label: "Aktif", desc: "Olahraga berat 6–7x seminggu" },
];

/** HRmax Tanaka (2001): 208 − 0,7 × umur. */
export const hrMax = (age: number) => 208 - 0.7 * age;

export const HR_ZONES = [
  { z: 1, name: "Pemanasan", lo: 0.5, hi: 0.6, desc: "Jalan santai, pemulihan" },
  { z: 2, name: "Bakar lemak", lo: 0.6, hi: 0.7, desc: "Bisa ngobrol lancar. Paling cocok untuk turun berat & pemula" },
  { z: 3, name: "Aerobik", lo: 0.7, hi: 0.8, desc: "Napas lebih berat, masih bisa bicara pendek" },
  { z: 4, name: "Ambang", lo: 0.8, hi: 0.9, desc: "Berat, hanya beberapa menit. Reli tenis yang panjang" },
  { z: 5, name: "Maksimal", lo: 0.9, hi: 1, desc: "Sprint singkat. Belum perlu untuk pemula" },
];
