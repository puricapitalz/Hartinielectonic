"""Data operasional untuk laporan first line sampai owner -> public/data/ops.json.

Pemakaian:
    python3 scripts/build_ops.py Hartini_Database_Sistem_2027_v5.xlsx

Sumber: database sistem versi 5. Dibanding versi sebelumnya, tutup kasir kini
per shift dan per mesin EDC, rincian per cara bayar pindah ke tabel sendiri
(sistem vs slip bukti), posisi barang punya nomor rak, dan saldo stok dipecah
per lot penerimaan sehingga umur stok bisa dihitung.

Keluaran:
    staff      id pegawai -> nama, cabang, jabatan (kasir)
    cashiers   penutupan kas per kasir per shift (t_setoran_kasir)   FL-1, SV-1
    methods    rincian per cara bayar tiap penutupan                 FL-1, SV-1
    shifts     jam kerja tiap shift (ref_shift)
    edc        mesin EDC per cabang (m_edc)
    stock      saldo gudang vs rak per model per cabang
    racks      nomor rak display & gudang per model per cabang        FL-2
    lots       umur stok per kelompok umur (t_stok_lot_saldo)         SV-5
    opname, nps, keluhan, pegawai                                     KPI cabang
"""

import json
import sys
from datetime import datetime
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
EPOCH = datetime(1899, 12, 30)
REF = datetime(2027, 12, 31)  # tanggal acuan laporan
BUCKETS = [30, 60, 90]  # kelompok umur stok: 0-30, 31-60, 61-90, >90 hari


def sheet(wb, name):
    ws = wb[name]
    it = ws.iter_rows(values_only=True)
    head = [str(c) for c in next(it)]
    return [dict(zip(head, r)) for r in it if r and r[0] is not None]


def serial(d):
    return None if d is None else (d - EPOCH).days


def n(v):
    return 0 if v is None else round(float(v))


def main(db_path):
    wb = load_workbook(db_path, read_only=True, data_only=True)
    branch = {r["kode_cabang"]: r["nama_cabang"] for r in sheet(wb, "m_cabang")}
    pegawai = sheet(wb, "m_pegawai")
    nama = {r["id_pegawai"]: r["nama"] for r in pegawai}
    model_of = {r["sku"]: r["kode_model"] for r in sheet(wb, "m_produk")}
    hpp = {}
    for r in sheet(wb, "m_harga_produk"):
        hpp.setdefault(model_of.get(r["sku"], r["sku"]), n(r["hpp_satuan"]))

    # ---------- penutupan kas per shift ----------
    staff = {}
    cashiers = []
    for r in sheet(wb, "t_setoran_kasir"):
        pid = r["id_kasir"]
        cab = branch.get(r["kode_cabang"], r["kode_cabang"])
        staff.setdefault(pid, [nama.get(pid, pid), cab, "Kasir"])
        tutup = r["dibuat_pada"]
        awal, akhir = r["transaksi_pertama"], r["transaksi_terakhir"]
        cashiers.append([
            r["no_setoran"],
            serial(r["tanggal"]),
            int(r["shift"] or 0),
            cab,
            pid,
            r["id_edc"] or "",
            n(r["jumlah_transaksi"]),
            n(r["jumlah_piutang"]),
            n(r["modal_kas_awal"]),
            n(r["penerimaan_tunai"]),
            n(r["kas_seharusnya"]),
            n(r["kas_fisik"]),
            n(r["selisih_kas"]),
            n(r["disetor_ke_brankas"]),
            str(r["status_kas"] or ""),
            (tutup.hour * 60 + tutup.minute) if tutup else 0,
            (awal.hour * 60 + awal.minute) if awal else 0,
            (akhir.hour * 60 + akhir.minute) if akhir else 0,
        ])
    cashiers.sort(key=lambda c: (c[1], c[3], c[2], c[4]))

    methods = {}
    for r in sheet(wb, "t_setoran_kasir_metode"):
        methods.setdefault(r["no_setoran"], []).append([
            r["metode_bayar"],
            n(r["jumlah_transaksi_sistem"]),
            n(r["nilai_sistem"]),
            n(r["jumlah_slip_bukti"]),
            n(r["nilai_slip_bukti"]),
            str(r["jenis_bukti"] or ""),
        ])

    shifts = [
        [int(r["shift"]), r["nama_shift"], str(r["jam_mulai"]), str(r["jam_selesai"])]
        for r in sheet(wb, "ref_shift")
    ]
    edc = {
        r["id_edc"]: [branch.get(r["kode_cabang"], r["kode_cabang"]), n(r["no_meja_kasir"]), r["bank_acquirer"]]
        for r in sheet(wb, "m_edc")
    }

    # ---------- saldo & nomor rak ----------
    saldo, racks = {}, {}
    for r in sheet(wb, "t_stok_saldo"):
        key = (branch.get(r["kode_cabang"], r["kode_cabang"]), model_of.get(r["sku"], r["sku"]))
        cell = saldo.setdefault(key, [0, 0])
        cell[0 if r["lokasi"] == "GDG" else 1] += n(r["stok_per_31des2027"])
    for r in sheet(wb, "m_posisi_rak"):
        key = (branch.get(r["kode_cabang"], r["kode_cabang"]), model_of.get(r["sku"], r["sku"]))
        cell = racks.setdefault(key, ["", ""])
        i = 0 if r["lokasi"] == "GDG" else 1
        if not cell[i]:
            cell[i] = r["kode_rak"]
    stock = [[b, m, v[0], v[1], *racks.get((b, m), ["", ""])] for (b, m), v in sorted(saldo.items())]

    # ---------- umur stok (aging) ----------
    lots = {}
    for r in sheet(wb, "t_stok_lot_saldo"):
        qty = n(r["qty"])
        if qty <= 0:
            continue
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        m = model_of.get(r["sku"], r["sku"])
        umur = (REF - r["tanggal_terima"]).days
        i = 0 if umur <= BUCKETS[0] else 1 if umur <= BUCKETS[1] else 2 if umur <= BUCKETS[2] else 3
        cell = lots.setdefault((b, m), [[0, 0], [0, 0], [0, 0], [0, 0]])
        cell[i][0] += qty
        cell[i][1] += qty * (n(r["hpp_satuan"]) or hpp.get(m, 0))
    lot_rows = [[b, m, *[x for pair in v for x in pair]] for (b, m), v in sorted(lots.items())]

    # ---------- akurasi stok opname ----------
    opn = {}
    for r in sheet(wb, "t_stok_opname"):
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        a = opn.setdefault(b, [0, 0, 0])
        a[0] += 1
        if r["selisih"]:
            a[1] += 1
            a[2] += abs(n(r["selisih"])) * hpp.get(model_of.get(r["sku"], ""), 0)
    opname = [[b, *v] for b, v in sorted(opn.items())]

    # ---------- NPS, keluhan, pegawai ----------
    nps_map = {}
    for r in sheet(wb, "t_survei_nps"):
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        a = nps_map.setdefault(b, [0, 0, 0])
        skor = n(r["skor_0_10"])
        a[0 if skor >= 9 else 1 if skor >= 7 else 2] += 1
    nps = [[b, *v] for b, v in sorted(nps_map.items())]

    kel = {}
    for r in sheet(wb, "t_keluhan_header"):
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        a = kel.setdefault(b, [0, 0, 0, 0])
        a[0] += 1
        selesai, target, masuk = r["waktu_selesai"], r["target_selesai"], r["waktu_masuk"]
        if selesai and target and selesai <= target:
            a[1] += 1
        if selesai and masuk:
            a[2] += round((selesai - masuk).total_seconds() / 3600)
        a[3] += n(r["biaya_ditanggung_toko"])
    keluhan = [[b, *v] for b, v in sorted(kel.items())]

    jml = {}
    for r in pegawai:
        if r["status_aktif"] != "Aktif":
            continue
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        jml[b] = jml.get(b, 0) + 1
    gaji = {}
    for r in sheet(wb, "t_penggajian"):
        if not str(r["periode"]).startswith("2027"):
            continue
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        gaji[b] = gaji.get(b, 0) + n(r["total_biaya_perusahaan"])
    orang = [[b, jml.get(b, 0), gaji.get(b, 0)] for b in sorted(jml)]

    # ---------- kode login kasir: KASIR + KOTA + nomor urut ----------
    per_cabang = {}
    for pid, (nm, cab, _) in sorted(staff.items()):
        per_cabang.setdefault(cab, []).append((pid, nm))
    kasir_codes = []
    for cab in sorted(per_cabang):
        kota = "".join(ch for ch in cab.upper() if ch.isalnum())
        for i, (pid, nm) in enumerate(per_cabang[cab], start=1):
            kasir_codes.append({"code": f"KASIR{kota}{i}", "id": pid, "nama": nm, "cabang": cab})
    gen = ROOT / "src" / "generated"
    gen.mkdir(parents=True, exist_ok=True)
    (gen / "cashiers.json").write_text(json.dumps(kasir_codes, ensure_ascii=False, separators=(",", ":")))

    ops = {
        "buckets": BUCKETS,
        "staff": staff,
        "shifts": shifts,
        "edc": edc,
        "cashiers": cashiers,
        "methods": methods,
        "stock": stock,
        "lots": lot_rows,
        "opname": opname,
        "nps": nps,
        "keluhan": keluhan,
        "pegawai": orang,
    }
    out = ROOT / "public" / "data" / "ops.json"
    out.write_text(json.dumps(ops, ensure_ascii=False, separators=(",", ":")))
    print(f"{out} ditulis ({out.stat().st_size / 1e6:.1f} MB)")
    print(f"  tutup kas {len(cashiers)} (per kasir per shift), rincian metode {sum(len(v) for v in methods.values())}")
    print(f"  shift {len(shifts)}, mesin EDC {len(edc)}, kasir {len(staff)}")
    print(f"  saldo stok {len(stock)} baris (termasuk nomor rak), lot umur {len(lot_rows)} baris")
    print(f"  opname {len(opname)} cabang, NPS {len(nps)}, keluhan {len(keluhan)}, pegawai {len(orang)}")
    print(f"  kode login kasir {len(kasir_codes)} (contoh: {kasir_codes[0]['code']} = {kasir_codes[0]['nama']})")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
