"""Rencana 5 tahun (Feasibility Study) + target cabang -> public/data/plan.json.

Pemakaian:
    python3 scripts/build_plan.py Kelompok_2_-_Feasibility_Study_5_Tahun.xlsx Hartini_Database_Sistem_2027.xlsx

Isi keluaran:
    years      penjualan, HPP, laba kotor, laba bersih rencana 2027-2031
    lines      6 lini produk FS + kategori web yang dipetakan ke tiap lini
    monthly    rencana bulanan tahun 1 (penjualan, HPP, unit)
    investment NPV, IRR, payback, BEP, margin of safety
    scenarios  uji sensitivitas yang sudah dihitung di FS
    targets    target penjualan & laba per cabang per bulan (t_target_cabang)
"""

import json
import sys
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
YEARS = [2027, 2028, 2029, 2030, 2031]

# Lini produk FS -> kategori di katalog web. Pemetaan diuji dengan membandingkan
# jumlah unit terjual tiap lini: semuanya cocok persis dengan sheet 3a FS.
LINE_CATEGORIES = {
    "Smartphone": ["Smartphone"],
    "Komputer, TV & Audio-Visual": [
        "Display Panel",
        "Computer",
        "Home Audio",
        "Digital Imaging",
        "Office Equipment",
    ],
    "AC, Kulkas & Mesin Cuci": ["Air Conditioner", "Refrigerator & Freezer", "Washer & Dryers"],
    "Peralatan Rumah Tangga & Dapur": ["Home Appliances", "Kitchen Appliances", "Personal Care"],
    "Energi, Aksesori & Hardware": ["Recording Media & Energy", "Hardware And Tools"],
    "Layanan Purna Jual": [],  # jasa, bukan barang katalog
}


def grid(ws):
    return [list(r) for r in ws.iter_rows(values_only=True)]


def find(rows, label, col=1, last=False):
    """Baris yang sel kolom `col`-nya persis `label` (pertama, atau terakhir)."""
    hit = [r for r in rows if len(r) > col and isinstance(r[col], str) and r[col].strip() == label]
    if not hit:
        raise KeyError(label)
    return hit[-1] if last else hit[0]


def nums(row, start):
    return [float(v) for v in row[start:] if isinstance(v, (int, float))]


def main(fs_path, db_path):
    fs = load_workbook(fs_path, read_only=True, data_only=True)

    # ---------- rencana per lini, per tahun (7b) ----------
    inc = grid(fs["7b-IncomeStatementYrs1-5"])
    rev_rows = {}
    cogs_rows = {}
    mode = None
    for r in inc:
        label = r[1].strip() if len(r) > 1 and isinstance(r[1], str) else ""
        if label == "Revenue":
            mode = "rev"
            continue
        if label == "Cost of Goods Sold":
            mode = "cogs"
            continue
        if label.startswith("Total"):
            mode = None
            continue
        if mode and label in LINE_CATEGORIES:
            vals = nums(r, 2)[:5]
            (rev_rows if mode == "rev" else cogs_rows)[label] = vals

    # ---------- rencana bulanan tahun 1 (3a) ----------
    sf = grid(fs["3a-SalesForecastYear1"])
    monthly = {
        "revenue": nums(find(sf, "Total Sales", last=True), 2)[:12],
        "cogs": nums(find(sf, "Total Cost of Goods Sold"), 2)[:12],
        "units": nums(find(sf, "Total Units Sold"), 2)[:12],
    }
    unit_price = {
        r[1].strip(): {"price": float(r[3]), "cost": float(r[4])}
        for r in sf
        if len(r) > 4
        and isinstance(r[1], str)
        and r[1].strip() in LINE_CATEGORIES
        and isinstance(r[3], (int, float))
    }

    # unit per lini per tahun: baris "unit Sold" tepat di bawah nama lini (7b tidak punya unit)
    line_units = {}
    current = None
    for r in grid(fs["3b-SalesForecastYrs1-5"]):
        label = r[1].strip() if len(r) > 1 and isinstance(r[1], str) else ""
        if label in LINE_CATEGORIES:
            current = label
        elif current and label.endswith("Sold"):
            line_units[current] = int(nums(r, 2)[0])
            current = None

    # ---------- kelayakan investasi (9) ----------
    kel = grid(fs["9-KelayakanInvestasi"])
    net = nums(find(kel, "Laba bersih"), 2)[:5]
    val = lambda label, col=2: next(
        v for v in [find(kel, label)[col]] if v is not None
    )
    investment = {
        "equity": float(val("Setoran pemilik/investor di awal")),
        "npv": float(val("NPV dengan nilai terminal")),
        "npvNoTerminal": float(val("NPV tanpa nilai terminal")),
        "irr": float(val("IRR investor (dengan nilai terminal)")),
        "irrNoTerminal": float(val("IRR tanpa nilai terminal")),
        "payback": str(val("Payback period (tahun)")),
        "moic": float(val("Kelipatan modal (MOIC)")),
        "roeY5": float(val("ROE Year 5")),
        "breakeven": float(val("Penjualan titik impas Year 1")),
        "marginOfSafety": float(val("Margin of safety Year 1")),
        "verdict": str(val("Kesimpulan")),
        "requiredReturn": float(val("Imbal hasil yang diminta investor (tab 4 C68)")),
    }

    # ---------- uji sensitivitas (9) ----------
    scenarios = []
    seen = False
    for r in kel:
        label = r[1].strip() if len(r) > 1 and isinstance(r[1], str) else ""
        if label == "Skenario":
            seen = True
            continue
        if seen and label and isinstance(r[3], (int, float)):
            scenarios.append(
                {
                    "name": label,
                    "change": str(r[2]),
                    "irr": float(r[3]),
                    "npv": float(r[4]),
                    "netY5": float(r[5]),
                }
            )

    # ---------- target cabang (database) ----------
    db = load_workbook(db_path, read_only=True, data_only=True)
    ws = db["t_target_cabang"]
    it = ws.iter_rows(values_only=True)
    head = [str(c) for c in next(it)]
    cab = db["m_cabang"]
    it2 = cab.iter_rows(values_only=True)
    h2 = [str(c) for c in next(it2)]
    name_of = {
        r[h2.index("kode_cabang")]: r[h2.index("nama_cabang")] for r in it2 if r[0] is not None
    }
    targets = []
    for r in it:
        if r[0] is None:
            continue
        d = dict(zip(head, r))
        targets.append(
            [
                int(d["bulan"]),
                name_of.get(d["kode_cabang"], d["kode_cabang"]),
                round(float(d["target_penjualan_dpp"] or 0)),
                round(float(d["target_laba_kontribusi"] or 0)),
            ]
        )

    lines = [
        {
            "name": name,
            "categories": cats,
            "revenue": [round(v) for v in rev_rows[name]],
            "cogs": [round(v) for v in cogs_rows[name]],
            "unitsY1": line_units.get(name, 0),
            "priceY1": round(unit_price.get(name, {}).get("price", 0)),
            "costY1": round(unit_price.get(name, {}).get("cost", 0)),
        }
        for name, cats in LINE_CATEGORIES.items()
    ]
    years = []
    for i, y in enumerate(YEARS):
        rev = sum(l["revenue"][i] for l in lines)
        cogs = sum(l["cogs"][i] for l in lines)
        years.append(
            {
                "year": y,
                "revenue": rev,
                "cogs": cogs,
                "gross": rev - cogs,
                "net": round(net[i]),
            }
        )

    plan = {
        "source": "Kelompok 2 - Feasibility Study 5 Tahun + t_target_cabang",
        "years": years,
        "lines": lines,
        "monthly": {k: [round(v) for v in vs] for k, vs in monthly.items()},
        "investment": investment,
        "scenarios": scenarios,
        "targets": targets,
    }
    out = ROOT / "public" / "data" / "plan.json"
    out.write_text(json.dumps(plan, ensure_ascii=False, separators=(",", ":")))
    print(f"{out} ditulis")
    for y in years:
        print(
            f"  {y['year']}: penjualan {y['revenue'] / 1e9:7.2f} M, HPP {y['cogs'] / 1e9:7.2f} M, "
            f"laba kotor {y['gross'] / 1e9:6.2f} M, laba bersih {y['net'] / 1e9:5.2f} M"
        )
    print(f"  lini {len(lines)}, skenario {len(scenarios)}, target {len(targets)} baris")
    print(f"  IRR {investment['irr']:.1%}, NPV {investment['npv'] / 1e9:.2f} M, {investment['verdict'][:60]}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
