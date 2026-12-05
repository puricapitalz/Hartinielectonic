"""Data operasional untuk laporan first line sampai owner -> public/data/ops.json.

Pemakaian:
    python3 scripts/build_ops.py Hartini_Database_Sistem_2027.xlsx

Isi keluaran (semua dari database sistem 2027):
    staff     id pegawai -> nama, cabang, jabatan (kasir & staf gudang)
    cashiers  penutupan kas harian per kasir (t_setoran_kasir)   -> laporan FL-1 & SV-1
    stock     saldo gudang vs rak per model per cabang           -> laporan FL-2 & SV-2
    opname    akurasi stok opname per cabang                     -> KPI kepala cabang
    nps       survei NPS per cabang                              -> KPI kepala cabang
    keluhan   keluhan & ketepatan SLA per cabang                 -> KPI kepala cabang
    pegawai   jumlah pegawai & biaya gaji 2027 per cabang        -> KPI kepala cabang
"""

import json
import sys
from datetime import datetime
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
EPOCH = datetime(1899, 12, 30)


def sheet(wb, name):
    ws = wb[name]
    it = ws.iter_rows(values_only=True)
    head = [str(c) for c in next(it)]
    return [dict(zip(head, r)) for r in it if r[0] is not None]


def serial(d):
    return None if d is None else (d - EPOCH).days


def n(v):
    return 0 if v is None else round(float(v))


def main(db_path):
    wb = load_workbook(db_path, read_only=True, data_only=True)
    branch = {r["kode_cabang"]: r["nama_cabang"] for r in sheet(wb, "m_cabang")}
    pegawai = sheet(wb, "m_pegawai")
    nama = {r["id_pegawai"]: r["nama"] for r in pegawai}

    # ---------- penutupan kas harian ----------
    staff = {}
    cashiers = []
    for r in sheet(wb, "t_setoran_kasir"):
        pid = r["id_kasir"]
        if pid not in staff:
            staff[pid] = [nama.get(pid, pid), branch.get(r["kode_cabang"], r["kode_cabang"]), "Kasir"]
        tutup = r["dibuat_pada"]
        cashiers.append([
            serial(r["tanggal"]),
            branch.get(r["kode_cabang"], r["kode_cabang"]),
            pid,
            n(r["jumlah_nota"]),
            n(r["modal_kas_awal"]),
            n(r["tunai_sistem"]),
            n(r["tunai_fisik_dihitung"]),
            n(r["selisih_tunai"]),
            n(r["qris_sistem"]),
            n(r["debit_sistem"]),
            n(r["kartu_kredit_sistem"]),
            n(r["transfer_sistem"]),
            n(r["cicilan_sistem"]),
            (tutup.hour * 60 + tutup.minute) if tutup else 0,
        ])
    cashiers.sort(key=lambda c: (c[0], c[1], c[2]))

    # ---------- saldo gudang vs rak, digabung ke tingkat model ----------
    model_of = {r["sku"]: r["kode_model"] for r in sheet(wb, "m_produk")}
    saldo = {}
    for r in sheet(wb, "t_stok_saldo"):
        key = (branch.get(r["kode_cabang"], r["kode_cabang"]), model_of.get(r["sku"], r["sku"]))
        cell = saldo.setdefault(key, [0, 0])
        cell[0 if r["lokasi"] == "GDG" else 1] += n(r["stok_per_31des2027"])
    stock = [[b, m, v[0], v[1]] for (b, m), v in sorted(saldo.items())]

    # ---------- akurasi stok opname ----------
    hpp = {}
    for r in sheet(wb, "m_harga_produk"):
        hpp[model_of.get(r["sku"], r["sku"])] = n(r["hpp_satuan"])
    opn = {}
    for r in sheet(wb, "t_stok_opname"):
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        a = opn.setdefault(b, [0, 0, 0])  # baris dihitung, baris selisih, nilai selisih
        a[0] += 1
        if r["selisih"]:
            a[1] += 1
            a[2] += abs(n(r["selisih"])) * hpp.get(model_of.get(r["sku"], ""), 0)
    opname = [[b, *v] for b, v in sorted(opn.items())]

    # ---------- NPS per cabang ----------
    nps_map = {}
    for r in sheet(wb, "t_survei_nps"):
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        a = nps_map.setdefault(b, [0, 0, 0])
        skor = n(r["skor_0_10"])
        a[0 if skor >= 9 else 1 if skor >= 7 else 2] += 1
    nps = [[b, *v] for b, v in sorted(nps_map.items())]

    # ---------- keluhan & SLA ----------
    kel = {}
    for r in sheet(wb, "t_keluhan_header"):
        b = branch.get(r["kode_cabang"], r["kode_cabang"])
        a = kel.setdefault(b, [0, 0, 0, 0])  # total, tepat waktu, total jam, biaya toko
        a[0] += 1
        selesai, target, masuk = r["waktu_selesai"], r["target_selesai"], r["waktu_masuk"]
        if selesai and target and selesai <= target:
            a[1] += 1
        if selesai and masuk:
            a[2] += round((selesai - masuk).total_seconds() / 3600)
        a[3] += n(r["biaya_ditanggung_toko"])
    keluhan = [[b, *v] for b, v in sorted(kel.items())]

    # ---------- pegawai & biaya gaji ----------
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
    # Tiap kasir punya kodenya sendiri supaya laporan tutup kas bisa dikunci ke
    # akun yang login (Revisi 1: kasir hanya melihat datanya sendiri).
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
        "staff": staff,
        "cashiers": cashiers,
        "stock": stock,
        "opname": opname,
        "nps": nps,
        "keluhan": keluhan,
        "pegawai": orang,
    }
    out = ROOT / "public" / "data" / "ops.json"
    out.write_text(json.dumps(ops, ensure_ascii=False, separators=(",", ":")))
    size = out.stat().st_size / 1e6
    print(f"{out} ditulis ({size:.1f} MB)")
    print(f"  penutupan kas {len(cashiers)} hari-kasir, {len(staff)} kasir")
    print(f"  saldo stok {len(stock)} baris cabang x model")
    print(f"  opname {len(opname)} cabang, NPS {len(nps)}, keluhan {len(keluhan)}, pegawai {len(orang)}")
    print(f"  kode login kasir {len(kasir_codes)} (contoh: {kasir_codes[0]['code']} = {kasir_codes[0]['nama']})")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
