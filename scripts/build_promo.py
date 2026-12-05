"""Promo Natal & Tahun Baru dari database -> src/generated/promo.json.

Pemakaian:
    python3 scripts/build_promo.py Hartini_Database_Sistem_2027.xlsx

Sumber: tabel m_promo dan m_promo_produk. Diskon per SKU warna digabung ke
tingkat model (katalog web memakai model), diambil yang terbesar.

Keputusan pemilik (kompromi 25%): model yang margin kotornya >= 33% diberi
diskon 25% penuh, karena setelah dipotong masih menyisakan margin sehat.
Model lain memakai diskon apa adanya dari database (2%-15%). Dengan begitu
klaim "diskon up to 25%" di flyer benar-benar ada barangnya, tanpa menjual
barang bermargin tipis di bawah modal.
"""

import json
import sys
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
PPN = 1.11  # harga jual sudah termasuk PPN efektif 11%
MARGIN_MIN = 0.33  # ambang margin agar sebuah model sanggup didiskon 25%
DISKON_PENUH = 0.25


def sheet(wb, name):
    ws = wb[name]
    it = ws.iter_rows(values_only=True)
    head = [str(c) for c in next(it)]
    return [dict(zip(head, r)) for r in it if r and r[0] is not None]


def main(db_path):
    wb = load_workbook(db_path, read_only=True, data_only=True)
    catalog = json.loads((ROOT / "src" / "generated" / "catalog.json").read_text())
    produk = {p["id"]: p for p in catalog["products"]}

    model_of = {r["sku"]: r["kode_model"] for r in sheet(wb, "m_produk")}
    head = sheet(wb, "m_promo")[0]

    per_model = {}
    for r in sheet(wb, "m_promo_produk"):
        m = model_of.get(r["sku"])
        if m in produk:
            pct = float(r["diskon_maksimum_persen"] or 0)
            per_model[m] = max(per_model.get(m, 0), pct)

    margin = lambda m: ((produk[m]["price"] / PPN) - produk[m]["cost"]) / (produk[m]["price"] / PPN)
    items = {}
    penuh = []
    for m, pct in per_model.items():
        if margin(m) >= MARGIN_MIN:
            items[m] = DISKON_PENUH
            penuh.append(m)
        else:
            items[m] = round(pct, 4)

    promo = {
        "kode": head["kode_promo"],
        "nama": head["nama_promo"],
        "mulai": str(head["tanggal_mulai"])[:10],
        "selesai": str(head["tanggal_selesai"])[:10],
        "maks": float(head["diskon_maksimum_persen"]),
        "minBelanja": float(head["minimum_belanja_rp"] or 0),
        "kanal": head["kanal"],
        "marginMin": MARGIN_MIN,
        "items": dict(sorted(items.items())),
    }
    out = ROOT / "src" / "generated" / "promo.json"
    out.write_text(json.dumps(promo, ensure_ascii=False, separators=(",", ":")))

    sisa = [
        ((produk[m]["price"] * (1 - DISKON_PENUH) / PPN) - produk[m]["cost"])
        / (produk[m]["price"] * (1 - DISKON_PENUH) / PPN)
        for m in penuh
    ]
    print(f"{out} ditulis")
    print(f"  promo {promo['kode']} {promo['mulai']} s/d {promo['selesai']}")
    print(f"  model berdiskon {len(items)} dari {len(produk)}")
    print(f"  diskon 25% penuh: {len(penuh)} model (margin tersisa {min(sisa):.1%}-{max(sisa):.1%})")
    lain = [v for m, v in items.items() if m not in penuh]
    print(f"  diskon data asli : {len(lain)} model ({min(lain):.0%}-{max(lain):.0%})")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
