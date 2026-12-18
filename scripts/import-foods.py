"""Ubah ../asset/Database_Gizi_Makanan_Minuman_Indonesia.xlsx jadi src/lib/foods.json.

Jalankan ulang setiap kali file Excel-nya diubah:
    python -I scripts/import-foods.py ../asset/Database_Gizi_Makanan_Minuman_Indonesia.xlsx src/lib/foods.json

ID tetap stabil: food_log & food_fav menyimpan id makanan, jadi makanan yang sudah ada
(dicocokkan dari nama, lihat GANTI_NAMA untuk yang namanya berubah) memakai id lamanya
dari foods.json yang sekarang. Makanan baru dapat id baru setelah id terbesar.
Kolom "No" di Excel hanya dipakai untuk urutan.

Semua nilai gizi di Excel = per porsi (kolom Berat, gram untuk makanan / ml untuk minuman).
"""
import json
import sys

import openpyxl

src, out = sys.argv[1], sys.argv[2]

# Nama lama -> nama baru di Excel (supaya id lama tetap menunjuk ke makanan yang sama)
GANTI_NAMA = {
    "dendeng balado": "dendeng batokok/balado",
    "es campur": "es campur / es teler",
    "es buah (sirup + susu)": "es buah",
    "burger": "beef burger",
    "pizza": "pizza beef pepperoni",
}
try:
    with open(out, encoding="utf-8") as fh:
        lama = json.load(fh)
except FileNotFoundError:
    lama = []
id_lama = {}
for f in lama:
    nama = f["n"].lower().strip()
    id_lama[GANTI_NAMA.get(nama, nama)] = f["id"]
id_berikut = max([f["id"] for f in lama], default=0) + 1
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
    # "±" di beberapa sel Excel rusak jadi karakter pengganti; kembalikan
    porsi = str(r[col["Porsi (URT)"]] or "").strip().replace("\ufffd", "±")
    # Tandai baris yang kalorinya meleset jauh dari 4P + 9L + 4K (angka sumber kemungkinan janggal)
    calc = 4 * p + 9 * f + 4 * c
    warn = (k > 20 or calc > 20) and abs(k - calc) > max(25, 0.35 * max(k, calc))
    nama = str(r[col["Makanan / Minuman"]]).strip()
    fid = id_lama.pop(nama.lower(), None)
    if fid is None:
        fid, id_berikut = id_berikut, id_berikut + 1
    foods.append({
        "id": fid,
        "c": str(r[col["Kategori"]]).strip(),
        "n": str(r[col["Makanan / Minuman"]]).strip(),
        "u": porsi if porsi and porsi != "-" else None,
        "g": grams,
        "ml": str(r[col["Kategori"]]).strip() == "Minuman",
        "k": k, "p": p, "f": f, "cb": c,
        "s": str(r[col["Sumber"]] or "").strip(),
        **({"w": True} if warn else {}),
    })

if len({f["id"] for f in foods}) != len(foods):
    sys.exit("id dobel, cek nama yang sama di Excel")
if id_lama:
    print("id lama yang tidak ada lagi di Excel (catatan lama tetap aman, pakai nama & kalori tersimpan):", id_lama)

with open(out, "w", encoding="utf-8") as fh:
    json.dump(foods, fh, ensure_ascii=False, separators=(",", ":"))
print(f"{len(foods)} item, {sum(1 for x in foods if x.get('w'))} ditandai janggal -> {out}")
