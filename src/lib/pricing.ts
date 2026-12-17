/* Harga Claude API per 1 juta token (USD), harga resmi Anthropic per Nov 2026. */
export const MODEL_PRICE: Record<string, { name: string; input: number; output: number }> = {
  "claude-opus-5-5": { name: "Claude Opus 5.5", input: 4, output: 20 },
  "claude-sonnet-5-5": { name: "Claude Sonnet 5.5", input: 2, output: 10 },
  "claude-haiku-5-5": { name: "Claude Haiku 5.5", input: 0.1, output: 0.5 },
};

/** Kurs asumsi untuk tampilan Rupiah (bisa diubah lewat env USD_IDR). */
export const USD_IDR_DEFAULT = 16500;

/** Perkiraan token per foto bila belum ada data nyata, dari tes 3 screenshot asli (Des 2026):
 *  masuk ±4.850 token (gambar + instruksi + format), keluar ±180–240 token. */
export const EST_TOKENS = { input: 4850, output: 250 };

export function priceOf(model: string) {
  const key = Object.keys(MODEL_PRICE).find((k) => model.startsWith(k));
  return key ? MODEL_PRICE[key] : MODEL_PRICE["claude-opus-5-5"];
}

export const costUsd = (model: string, input: number, output: number) => {
  const p = priceOf(model);
  return (input * p.input + output * p.output) / 1_000_000;
};
