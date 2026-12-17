/** Jenis olahraga (sport). Urutan = urutan tampil. */
export const JENIS_KARDIO: Record<string, string> = {
  tennis: "Tennis",
  renang: "Renang",
  treadmill: "Treadmill",
  gym: "Gym / beban",
  lari: "Lari",
  sepeda: "Sepeda",
  lainnya: "Lainnya",
};

/** Warna tetap per sport (ikut sportnya, bukan urutan), dipakai di semua grafik. */
export const WARNA_SPORT: Record<string, string> = {
  tennis: "var(--series-1)",
  renang: "var(--series-2)",
  treadmill: "var(--series-3)",
  gym: "var(--series-4)",
  lari: "var(--series-5)",
  sepeda: "var(--series-6)",
  lainnya: "var(--chart-text)",
};
