"""Ubah ../asset/Database_Gizi_Makanan_Minuman_Indonesia.xlsx jadi src/lib/foods.json.

Jalankan ulang setiap kali file Excel-nya diubah:
    python -I scripts/import-foods.py ../asset/Database_Gizi_Makanan_Minuman_Indonesia.xlsx src/lib/foods.json

Semua nilai gizi di Excel = per porsi (kolom Berat, gram untuk makanan / ml untuk minuman).
"""
import json
import sys

import openpyxl

src, out = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
rows = list(wb["Database"].iter_rows(values_only=True))
head = [str(h).strip() if h else "" for h in rows[0]]
col = {h: i for i, h in enumerate(head)}


def num(x):
    try:
        return round(float(x), 1)
    except (TypeError, ValueError):
        return 0.0


foods = []
for r in rows[1:]:
    if not r or not r[col["Makanan / Minuman"]]:
        continue
    k, p, f, c = (num(r[col[h]]) for h in ("Kalori (kkal)", "Protein (g)", "Lemak (g)", "Karbohidrat (g)"))
    grams = num(r[col["Berat (g/ml)"]])
    if grams <= 0:
        continue
    porsi = str(r[col["Porsi (URT)"]] or "").strip()
    # Tandai baris yang kalorinya meleset jauh dari 4P + 9L + 4K (angka sumber kemungkinan janggal)
    calc = 4 * p + 9 * f + 4 * c
    warn = (k > 20 or calc > 20) and abs(k - calc) > max(25, 0.35 * max(k, calc))
    foods.append({
        "id": int(r[col["No"]]),
        "c": str(r[col["Kategori"]]).strip(),
        "n": str(r[col["Makanan / Minuman"]]).strip(),
        "u": porsi if porsi and porsi != "-" else None,
        "g": grams,
        "ml": str(r[col["Kategori"]]).strip() == "Minuman",
        "k": k, "p": p, "f": f, "cb": c,
        "s": str(r[col["Sumber"]] or "").strip(),
        **({"w": True} if warn else {}),
    })

with open(out, "w", encoding="utf-8") as fh:
    json.dump(foods, fh, ensure_ascii=False, separators=(",", ":"))
print(f"{len(foods)} item, {sum(1 for x in foods if x.get('w'))} ditandai janggal -> {out}")
