"""Ekspor database website Hartini (hasil build_data.py) kembali ke satu file Excel.

Pemakaian:
    python3 scripts/export_excel.py keluaran.xlsx

Sumber: src/generated/catalog.json + public/data/*.json, yaitu data yang benar-benar
dipakai website. Isinya sama dengan workbook asli ditambah kolom hasil olahan web:
sub-kategori, atribut produk, warna (contoh), status jual, nama sales per faktur,
baris barang per faktur, ulasan, dan retur.
"""

import json
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
EPOCH = date(1899, 12, 30)
HEAD_FILL = PatternFill("solid", fgColor="12285C")
HEAD_FONT = Font(color="FFFFFF", bold=True, size=10)


def load(rel):
    return json.loads((ROOT / rel).read_text())


def d(serial):
    """Serial Excel -> tanggal; None tetap kosong."""
    return None if serial in (None, "") else EPOCH + timedelta(days=int(serial))


def iso(text):
    return None if not text else datetime.fromisoformat(text[:19]).date()


def sheet(wb, name, headers, rows, widths=None, note=None):
    ws = wb.create_sheet(name)
    if note:
        ws.append([note])
    ws.append(list(headers))
    head_row = ws.max_row
    for r in rows:
        ws.append(list(r))
    for i, h in enumerate(headers, start=1):
        letter = get_column_letter(i)
        ws.column_dimensions[letter].width = (widths or {}).get(h, min(max(len(str(h)) + 4, 12), 46))
        c = ws.cell(row=head_row, column=i)
        c.fill = HEAD_FILL
        c.font = HEAD_FONT
        c.alignment = Alignment(vertical="center", wrap_text=True)
    ws.freeze_panes = ws.cell(row=head_row + 1, column=1)
    ws.auto_filter.ref = f"A{head_row}:{get_column_letter(len(headers))}{ws.max_row}"
    return ws


def main(out):
    catalog = load("src/generated/catalog.json")
    sales = load("public/data/sales-2027.json")
    customers = load("public/data/customers-2027.json")
    reviews = load("public/data/reviews-2027.json")
    invoices = load("public/data/invoices-2027.json")
    recon = load("public/data/recon-2027.json")
    products, branches, params = catalog["products"], catalog["branches"], catalog["params"]
    skus = sales["skus"]
    hormat = lambda nama, tipe: f"Bapak/Ibu {nama}" if tipe == "Perorangan" else nama

    wb = Workbook()
    wb.remove(wb.active)

    # ---------- Info ----------
    ws = wb.create_sheet("Info")
    for row in [
        ["DATABASE WEBSITE HARTINI ELECTRONIC"],
        ["Dibuat", datetime.now().strftime("%d %B %Y %H:%M")],
        ["Sumber", "Data yang dipakai website hartinielectonic.vercel.app"],
        ["Asal data", "DB_HARTINI_toko_elektronik_2027.xlsx, diolah scripts/build_data.py"],
        [],
        ["CATATAN DATA OLAHAN (tidak ada di workbook asli)"],
        ["Sub-Kategori", "Kolom Excel hanya terisi 13 SKU energi; sisanya diturunkan dari nama produk."],
        ["Atribut produk", "RAM, jumlah pintu, kapasitas, layar, daya: diurai dari nama + kolom Spesifikasi."],
        ["Warna", "DATA CONTOH. Workbook asli tidak punya kolom warna."],
        ["Status jual", "Bawaan semua Aktif; admin dapat menonaktifkan lewat dasbor (tersimpan di browser)."],
        ["Nama sales faktur", "Sheet Invoice tidak punya kolom sales; diambil lewat No Referensi ke Data Penjualan."],
        ["Baris faktur", "Dari Data Penjualan (1 nota 1 SKU) atau Detail Transaksi Layanan (bisa 2-3 baris)."],
        ["Ulasan", "Tidak ada di workbook asli. Dibentuk dari pengiriman selesai, pembelian di toko, dan retur."],
        ["Retur", "Dari sheet Keluhan & Klaim Garansi, penanganan Refund / Retur, 1 unit per klaim."],
        [],
        ["DAFTAR SHEET"],
    ]:
        ws.append(row)
    ws["A1"].font = Font(bold=True, size=14, color="12285C")
    ws.column_dimensions["A"].width = 22
    ws.column_dimensions["B"].width = 100

    daftar = []

    # ---------- Produk ----------
    head = [
        "SKU", "Nama Produk", "Kategori", "Sub-Kategori", "Merek", "Warna (contoh)",
        "Harga Beli (Rp)", "Harga Jual (Rp)", "Stok Awal", "Barang Masuk", "Stok Akhir",
        "Stok Minimum", "Status Stok", "Rata-rata Jual / Bulan", "Stock Cukup (bulan)",
        "Rekomendasi Order", "Unit Terjual 2027", "Kelas ABC", "Rating", "Jumlah Ulasan",
        "Garansi (bulan)", "Supplier", "Spesifikasi", "Status Jual", "Atribut",
    ]
    rows = [
        [
            p["id"], p["name"], p["category"], p["subcategory"], p["brand"], p["color"],
            p["cost"], p["price"], p["stockStart"], p["stockIn"], p["stock"], p["stockMin"],
            p["stockStatus"], p["avgMonthly"], p["cover"], p["reorder"], p["sold"], p["abc"],
            p["rating"], p["reviewCount"], p["warranty"], p["supplier"], p["spec"],
            "Aktif" if p["active"] else "Nonaktif",
            " · ".join(f"{a}: {b}" for a, b in p["attrs"]),
        ]
        for p in products
    ]
    sheet(wb, "Produk", head, rows, {"Nama Produk": 38, "Spesifikasi": 46, "Atribut": 46})
    daftar.append(["Produk", f"{len(rows)} SKU + sub-kategori, warna, atribut, status jual"])

    # ---------- Atribut Produk ----------
    rows = []
    for p in products:
        rows.append([p["id"], p["name"], p["category"], p["subcategory"], "Warna", p["color"]])
        for label, value in p["attrs"]:
            rows.append([p["id"], p["name"], p["category"], p["subcategory"], label, value])
    sheet(
        wb, "Atribut Produk",
        ["SKU", "Nama Produk", "Kategori", "Sub-Kategori", "Atribut", "Nilai"],
        rows, {"Nama Produk": 38},
        note="Satu baris = satu atribut. Warna adalah data contoh.",
    )
    daftar.append(["Atribut Produk", f"{len(rows)} baris atribut (warna, RAM, pintu, kapasitas, dll.)"])

    # ---------- Cabang ----------
    head = [
        "Kode Cabang", "Nama Cabang", "Kota", "Provinsi", "Zona Wilayah", "Alamat", "Telepon",
        "Layanan Unggulan", "Kepala Cabang", "Tanggal Buka", "Luas Toko (m2)", "Jumlah Pegawai",
        "Kode Gudang", "Kapasitas Gudang (unit)",
    ]
    rows = [
        [
            b["code"], b["branch"], b["city"], b["province"], b["zone"], b["address"], b["phone"],
            b["service"], b["head"], date.fromisoformat(b["opened"]), b["area"], b["staff"],
            b["warehouse"], b["warehouseCapacity"],
        ]
        for b in branches
    ]
    sheet(wb, "Cabang", head, rows, {"Alamat": 42})
    daftar.append(["Cabang", f"{len(rows)} cabang"])

    # ---------- Pelanggan ----------
    head = [
        "ID Pelanggan", "Nama", "Sapaan Faktur", "Kota", "Cabang Asal", "Tanggal Bergabung",
        "Total Belanja (Rp)", "Jumlah Transaksi", "Terakhir Belanja", "Tier Loyalti",
        "Status Aktivitas", "Tipe Pelanggan", "No. HP", "Email", "Alamat", "Poin Member",
    ]
    rows = [
        [
            c[0], c[1], hormat(c[1], c[10]), c[2], c[3], d(c[4]), c[5], c[6], d(c[7]), c[8],
            c[9], c[10], c[11], c[12], c[13], c[14],
        ]
        for c in customers
    ]
    sheet(wb, "Pelanggan", head, rows, {"Alamat": 42, "Email": 34})
    daftar.append(["Pelanggan", f"{len(rows)} pelanggan + kolom sapaan faktur"])

    # ---------- Transaksi Penjualan ----------
    head = [
        "Nomor Transaksi", "Tanggal", "Cabang", "SKU", "Nama Produk", "Kategori", "Qty",
        "Harga Jual (Rp)", "Diskon", "Omzet (Rp)", "HPP (Rp)", "Laba Kotor (Rp)", "Metode Bayar",
        "Segmen", "ID Pelanggan", "Status Pembayaran",
    ]
    rows = [
        [
            r[0], d(r[1]), r[2], r[3], skus.get(r[3], ["", "", 0])[0], skus.get(r[3], ["", "", 0])[1],
            r[4], r[5], r[6], r[7], r[8], r[7] - r[8], r[9], r[10], r[11], r[12],
        ]
        for r in sales["rows"]
    ]
    sheet(wb, "Transaksi Penjualan", head, rows, {"Nama Produk": 38})
    daftar.append(["Transaksi Penjualan", f"{len(rows)} baris transaksi toko 2027"])

    # ---------- Faktur ----------
    head = [
        "No Invoice", "Tanggal", "Jenis Faktur", "Cabang", "ID Pelanggan", "Nama Pelanggan",
        "Sapaan Faktur", "Tipe Pelanggan", "Nama Sales", "Tanggal Kirim", "Via",
        "Status Pembayaran", "Metode / Sumber Order", "No Faktur Pajak", "DPP (Rp)", "PPN (Rp)",
        "Total Tagihan (Rp)", "Jatuh Tempo", "Jumlah Baris",
    ]
    rows = [
        [
            v[0], d(v[6]), v[5], v[4], v[1], v[2], hormat(v[2], v[17]), v[17], v[3], d(v[8]),
            v[9], v[10], v[11], v[12], v[14], v[15], v[13], d(v[7]), len(v[16]),
        ]
        for v in invoices
    ]
    sheet(wb, "Faktur", head, rows, {"Nama Pelanggan": 32, "Sapaan Faktur": 34, "Via": 32})
    daftar.append(["Faktur", f"{len(rows)} faktur (kunci utama: No Invoice)"])

    # ---------- Faktur Detail ----------
    rows = [
        [v[0], i + 1, l[0], l[1], l[2], l[3], l[4]]
        for v in invoices
        for i, l in enumerate(v[16])
    ]
    sheet(
        wb, "Faktur Detail",
        ["No Invoice", "Urutan", "Kode", "Nama", "Qty", "Harga (Rp)", "Total (Rp)"],
        rows, {"Nama": 44},
        note="Baris barang/jasa tiap faktur. Relasi: No Invoice -> sheet Faktur.",
    )
    daftar.append(["Faktur Detail", f"{len(rows)} baris barang/jasa"])

    # ---------- Ulasan ----------
    head = [
        "ID Ulasan", "No Transaksi / Pesanan", "SKU", "Nama Produk", "ID Pelanggan",
        "Nama Pelanggan", "Rating", "Komentar", "Tanggal", "Balasan Admin", "Cabang", "Sumber",
    ]
    rows = [
        [
            v["id"], v["orderId"], v["productId"], skus.get(v["productId"], ["", "", 0])[0],
            v.get("customerId", ""), v.get("customer", ""), v["rating"], v["comment"],
            iso(v["createdAt"]), v.get("adminReply", ""), v.get("branch", ""), v.get("source", "web"),
        ]
        for v in reviews
    ]
    sheet(wb, "Ulasan", head, rows, {"Komentar": 56, "Balasan Admin": 46, "Nama Produk": 34})
    daftar.append(["Ulasan", f"{len(rows)} ulasan (dibentuk dari data penjualan & retur)"])

    # ---------- Retur ----------
    head = [
        "No Klaim", "No Transaksi", "Cabang", "SKU", "Nama Produk", "Qty", "Omzet Berkurang (Rp)",
        "HPP Berkurang (Rp)", "Tanggal Klaim", "Tanggal Selesai", "Jenis Keluhan",
        "Status Penanganan", "Teknisi / PIC", "Sumber",
    ]
    rows = [
        [
            v["id"], v["ref"], v["branch"], v["sku"], v["name"], v["qty"], v["omzet"], v["hpp"],
            iso(v.get("claimDate", "")), iso(v.get("date", "")), v["reason"],
            v.get("status", "Selesai"), v.get("pic", ""), v["source"],
        ]
        for v in sales["returns"]
    ]
    sheet(wb, "Retur", head, rows, {"Nama Produk": 36, "Jenis Keluhan": 34})
    daftar.append(["Retur", f"{len(rows)} klaim refund/retur"])

    # ---------- Pengiriman ----------
    tarif = {t["code"]: t["name"] for t in catalog["tariffs"]}
    head = [
        "No Transaksi", "No Order Layanan", "Kode Tarif", "Nama Tarif", "Status Pengiriman",
        "Tanggal Order", "Tanggal Selesai", "Biaya (Rp)", "Petugas",
    ]
    rows = [
        [trx, s[0], s[1], tarif.get(s[1], s[1]), s[2], d(s[3]), d(s[4]), s[5], s[6]]
        for trx, s in sales["ship"].items()
    ]
    sheet(wb, "Pengiriman", head, rows, {"Nama Tarif": 36})
    daftar.append(["Pengiriman", f"{len(rows)} order pengiriman transaksi toko"])

    # ---------- Biaya Operasional ----------
    head = [
        "Bulan", "Cabang", "Gaji & Tunjangan (Rp)", "Sewa (Rp)", "Listrik & Air (Rp)",
        "Marketing (Rp)", "Logistik (Rp)", "Lain-lain (Rp)", "Total Biaya (Rp)",
    ]
    rows = [[o[0], o[1], *o[2:8], sum(o[2:8])] for o in sales["opex"]]
    sheet(wb, "Biaya Operasional", head, rows)
    daftar.append(["Biaya Operasional", f"{len(rows)} baris biaya per cabang per bulan"])

    # ---------- Parameter ----------
    rows = [
        ["Tarif PPN", params["ppn"], "Harga jual sudah termasuk PPN"],
        ["Rupiah per 1 Poin Member", params["rpPerPoint"], "Poin = total belanja / nilai ini"],
        ["Lead Time Supplier (bulan)", params["leadTime"], "Dipakai rumus rekomendasi order"],
        ["Target Stok Cover (bulan)", params["coverTarget"], "Stok ideal setelah order"],
        ["Batas Overstock (bulan)", params["overstock"], "Stok cukup >= nilai ini = OVERSTOCK"],
        ["Status Aktif (hari)", params["activeDays"], "<= nilai ini sejak belanja terakhir"],
        ["Status Kurang Aktif (hari)", params["lessActiveDays"], "<= nilai ini = Kurang Aktif"],
    ]
    rows += [[f"Tier {t['name']} - min. belanja", t["min"], "Total belanja >= nilai ini"] for t in params["tiers"]]
    rows += [[f"{t['code']} {t['name']}", t["fee"], t["sla"]] for t in catalog["tariffs"]]
    sheet(wb, "Parameter", ["Parameter", "Nilai", "Keterangan"], rows, {"Keterangan": 52, "Parameter": 36})
    daftar.append(["Parameter", "Parameter sistem, tier member, dan tarif pengiriman"])

    # ---------- Rekonsiliasi ----------
    rows = [
        ["Faktur ganda transaksi cicilan", recon["doubleInvoice"]["count"], "PPN tercatat dua kali", recon["doubleInvoice"]["ppn"]],
        ["Transaksi ritel tanpa invoice", recon["noInvoice"]["count"], "Omzet tanpa faktur", recon["noInvoice"]["omzet"]],
        ["", "", "PPN tidak tercatat", recon["noInvoice"]["ppn"]],
        ["PPN tercatat di invoice", "", "", recon["ppnInvoice"]],
        ["PPN seharusnya", "", "", recon["ppnShould"]],
        ["Klaim retur", recon["returns"]["claims"], f"Selesai {recon['returns']['done']}, proses {recon['returns']['inProcess']}", recon["returns"]["omzet"]],
        ["Tagihan pengiriman dalam kota", recon["shippingCityFee"]["count"], f"@ {recon['shippingCityFee']['fee']}", recon["shippingCityFee"]["total"]],
        ["Order layanan dibatalkan", recon["cancelledOrders"]["count"], f"{recon['cancelledOrders']['lines']} baris detail masih bernilai", recon["cancelledOrders"]["lineTotal"]],
        ["Katalog web vs database", recon["catalog"]["web"], f"dari {recon['catalog']['excel']} SKU (kini seluruhnya tampil)", ""],
        ["Cabang tertua", recon["oldestBranch"]["name"], recon["oldestBranch"]["opened"], ""],
    ]
    sheet(wb, "Rekonsiliasi", ["Temuan", "Jumlah", "Keterangan", "Nilai (Rp)"], rows, {"Keterangan": 52, "Temuan": 34})
    daftar.append(["Rekonsiliasi", "Angka temuan Excel vs web"])

    for name, ket in daftar:
        ws.append([name, ket])

    wb.save(out)
    print(f"{out} tersimpan")
    for name, ket in daftar:
        print(f"  {name}: {ket}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
