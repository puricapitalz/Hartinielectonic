// Data & rumus laporan operasional, mengikuti sheet Spesifikasi_Laporan di
// database sistem 2027 (FL-1, FL-2, SV-1, SV-2, TP-1, TP-2/TP-3).
// Sumber angka: public/data/ops.json (scripts/build_ops.py).
import { useEffect, useState } from "react";
import { params, products } from "./data";
import { REF_SERIAL, type SalesDb, type Tx } from "./finance";

/** [tanggal, cabang, idKasir, nota, modal, tunaiSistem, tunaiFisik, selisih,
 *  qris, debit, kartuKredit, transfer, cicilan, menitTutupKas] */
export type CashierRow = [
  number,
  string,
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export type Ops = {
  /** id pegawai -> [nama, cabang, jabatan] */
  staff: Record<string, [string, string, string]>;
  cashiers: CashierRow[];
  /** [cabang, model, saldo gudang, saldo rak] */
  stock: Array<[string, string, number, number]>;
  /** [cabang, baris dihitung, baris selisih, nilai selisih Rp] */
  opname: Array<[string, number, number, number]>;
  /** [cabang, promoter, passive, detractor] */
  nps: Array<[string, number, number, number]>;
  /** [cabang, total keluhan, selesai tepat waktu, total jam, biaya ditanggung toko] */
  keluhan: Array<[string, number, number, number, number]>;
  /** [cabang, jumlah pegawai aktif, biaya gaji 2027] */
  pegawai: Array<[string, number, number]>;
};

let cache: Promise<Ops> | null = null;
export function loadOps(): Promise<Ops> {
  cache ||= fetch(`${import.meta.env.BASE_URL}data/ops.json`).then((r) => {
    if (!r.ok) throw new Error("gagal memuat data operasional");
    return r.json() as Promise<Ops>;
  });
  cache.catch(() => (cache = null));
  return cache;
}

export function useOps() {
  const [ops, setOps] = useState<Ops | null>(null);
  useEffect(() => {
    let off = false;
    loadOps()
      .then((o) => !off && setOps(o))
      .catch(() => !off && setOps(null));
    return () => {
      off = true;
    };
  }, []);
  return ops;
}

export const PAY_LABELS = [
  ["Tunai", 5],
  ["QRIS", 8],
  ["Kartu Debit", 9],
  ["Kartu Kredit", 10],
  ["Transfer Bank", 11],
  ["Cicilan 0%", 12],
] as const;

export const jam = (menit: number) =>
  `${String(Math.floor(menit / 60)).padStart(2, "0")}.${String(menit % 60).padStart(2, "0")}`;

// ---------- FL-1: penutupan kas harian ----------
export type Closing = {
  row: CashierRow;
  kasir: string;
  nonTunai: number;
  penjualan: number;
  seharusnya: number;
  selisih: number;
};

export function closingOf(ops: Ops, row: CashierRow): Closing {
  const nonTunai = row[8] + row[9] + row[10] + row[11] + row[12];
  return {
    row,
    kasir: ops.staff[row[2]]?.[0] ?? row[2],
    nonTunai,
    penjualan: row[5] + nonTunai,
    // tunai seharusnya = modal kas awal + penjualan tunai
    seharusnya: row[4] + row[5],
    selisih: row[7],
  };
}

// ---------- SV-1: evaluasi kasir ----------
export type CashierScore = {
  id: string;
  nama: string;
  hari: number;
  nota: number;
  penjualan: number;
  hariSelisih: number;
  rasio: number;
  kurang: number;
  lebih: number;
  rataJam: number;
  notaPerHari: number;
  kategori: "Teliti" | "Perlu dibina" | "Ceroboh";
};

/** Kategori mengikuti SV-1: teliti <3%, perlu dibina 3-10%, ceroboh >10% atau kurang > Rp500rb. */
export function cashierScores(ops: Ops, branch: string | null, months: number[]): CashierScore[] {
  const inRange = (serial: number) =>
    months.includes(new Date(Date.UTC(1899, 11, 30) + serial * 86400000).getUTCMonth());
  const map = new Map<string, CashierScore>();
  for (const r of ops.cashiers) {
    if ((branch && r[1] !== branch) || !inRange(r[0])) continue;
    const c = closingOf(ops, r);
    const s =
      map.get(r[2]) ??
      ({
        id: r[2],
        nama: c.kasir,
        hari: 0,
        nota: 0,
        penjualan: 0,
        hariSelisih: 0,
        rasio: 0,
        kurang: 0,
        lebih: 0,
        rataJam: 0,
        notaPerHari: 0,
        kategori: "Teliti",
      } as CashierScore);
    s.hari += 1;
    s.nota += r[3];
    s.penjualan += c.penjualan;
    s.rataJam += r[13];
    if (r[7] !== 0) s.hariSelisih += 1;
    if (r[7] < 0) s.kurang += -r[7];
    if (r[7] > 0) s.lebih += r[7];
    map.set(r[2], s);
  }
  return [...map.values()]
    .map((s) => {
      s.rasio = s.hari ? s.hariSelisih / s.hari : 0;
      s.rataJam = s.hari ? Math.round(s.rataJam / s.hari) : 0;
      s.notaPerHari = s.hari ? s.nota / s.hari : 0;
      s.kategori =
        s.rasio > 0.1 || s.kurang > 500_000
          ? "Ceroboh"
          : s.rasio >= 0.03
            ? "Perlu dibina"
            : "Teliti";
      return s;
    })
    .sort((a, b) => b.rasio - a.rasio || b.kurang - a.kurang);
}

// ---------- kecepatan jual per cabang (dasar FL-2, SV-2, TP-1) ----------
export type Velocity = {
  /** unit terjual 2027 di cabang ini */
  unit: number;
  /** rata-rata unit per bulan */
  perBulan: number;
  /** hari sejak penjualan terakhir (acuan 31 Des 2027) */
  hariSejakJual: number;
};

export function velocityIndex(rows: Tx[]) {
  const map = new Map<string, Velocity>();
  for (const t of rows) {
    const key = `${t.branch}|${t.sku}`;
    const v = map.get(key) ?? { unit: 0, perBulan: 0, hariSejakJual: 999 };
    v.unit += t.qty;
    v.hariSejakJual = Math.min(v.hariSejakJual, REF_SERIAL - t.serial);
    map.set(key, v);
  }
  for (const v of map.values()) v.perBulan = v.unit / 12;
  return map;
}

const EMPTY: Velocity = { unit: 0, perBulan: 0, hariSejakJual: 999 };
export const velocityOf = (idx: Map<string, Velocity>, branch: string, sku: string) =>
  idx.get(`${branch}|${sku}`) ?? EMPTY;

export const productName = (sku: string) => products.find((p) => p.id === sku);

export type Speed = "Cepat" | "Normal" | "Lambat";
export const speedOf = (hari: number): Speed =>
  hari <= 30 ? "Cepat" : hari <= 90 ? "Normal" : "Lambat";

// ---------- FL-2: gudang vs rak ----------
export type ShelfRow = {
  sku: string;
  nama: string;
  kategori: string;
  gdg: number;
  rak: number;
  minimum: number;
  pindah: number;
  speed: Speed;
  hariSejakJual: number;
  perBulan: number;
};

/**
 * Display minimum: 2 unit untuk barang cepat (terjual <= 30 hari lalu), 1 unit
 * untuk sisanya. Pindahkan dari gudang ke rak bila rak di bawah minimum dan
 * gudang masih ada (aturan FL-2).
 */
export function shelfReport(ops: Ops, branch: string, vel: Map<string, Velocity>): ShelfRow[] {
  const out: ShelfRow[] = [];
  for (const [b, sku, gdg, rak] of ops.stock) {
    if (b !== branch) continue;
    const p = productName(sku);
    if (!p) continue;
    const v = velocityOf(vel, b, sku);
    const minimum = v.hariSejakJual <= 30 ? 2 : 1;
    out.push({
      sku,
      nama: p.name,
      kategori: p.category,
      gdg,
      rak,
      minimum,
      pindah: rak < minimum ? Math.min(minimum - rak, gdg) : 0,
      speed: speedOf(v.hariSejakJual),
      hariSejakJual: v.hariSejakJual,
      perBulan: v.perBulan,
    });
  }
  return out.sort((a, b) => b.pindah - a.pindah || a.rak - b.rak || b.perBulan - a.perBulan);
}

// ---------- SV-2: beli ulang (kulakan) ----------
export type ReorderRow = {
  sku: string;
  nama: string;
  kategori: string;
  stok: number;
  perBulan: number;
  cover: number;
  titikPesan: number;
  saran: number;
  hariSejakJual: number;
  keputusan: "Beli ulang" | "Pantau" | "Jangan beli";
  alasan: string;
  nilai: number;
};

/**
 * SV-2. Batas minimal pergerakan = 0,5 unit/bulan (6 unit setahun di satu cabang).
 * Titik pesan ulang = rata-rata per bulan x (lead time + cadangan 0,5 bulan).
 * Saran beli = rata-rata per bulan x (lead time + target cover) - stok.
 */
export function reorderReport(ops: Ops, branch: string, vel: Map<string, Velocity>): ReorderRow[] {
  const lead = params.leadTime;
  const target = params.coverTarget;
  const out: ReorderRow[] = [];
  for (const [b, sku, gdg, rak] of ops.stock) {
    if (b !== branch) continue;
    const p = productName(sku);
    if (!p) continue;
    const v = velocityOf(vel, b, sku);
    const stok = gdg + rak;
    const cover = v.perBulan > 0 ? stok / v.perBulan : 99;
    const titikPesan = v.perBulan * (lead + 0.5);
    const laku = v.perBulan >= 0.5 && v.hariSejakJual <= 30;
    const perlu = cover < lead + target;
    const saran = Math.max(0, Math.ceil(v.perBulan * (lead + target) - stok));
    let keputusan: ReorderRow["keputusan"] = "Pantau";
    let alasan = "Stok masih cukup sampai barang berikutnya datang.";
    if (perlu && laku) {
      keputusan = "Beli ulang";
      alasan = `Stok tinggal ${cover.toFixed(1)} bulan, di bawah lead time ${lead} + cover ${target} bulan, dan masih laku.`;
    } else if (perlu && !laku) {
      keputusan = "Jangan beli";
      alasan =
        v.perBulan < 0.5
          ? "Stok menipis tapi pergerakannya di bawah 0,5 unit/bulan."
          : `Stok menipis tapi terakhir terjual ${v.hariSejakJual} hari lalu.`;
    }
    if (perlu || stok === 0)
      out.push({
        sku,
        nama: p.name,
        kategori: p.category,
        stok,
        perBulan: v.perBulan,
        cover,
        titikPesan,
        saran: keputusan === "Beli ulang" ? saran : 0,
        hariSejakJual: v.hariSejakJual,
        keputusan,
        alasan,
        nilai: (keputusan === "Beli ulang" ? saran : 0) * p.cost,
      });
  }
  const order = { "Beli ulang": 0, Pantau: 1, "Jangan beli": 2 };
  return out.sort((a, b) => order[a.keputusan] - order[b.keputusan] || b.nilai - a.nilai);
}

// ---------- TP-1: dead stock se-perusahaan ----------
export type DeadRow = {
  sku: string;
  nama: string;
  kategori: string;
  cabangStok: number;
  cabangLambat: number;
  cabangLebih: number;
  rasio: number;
  stok: number;
  unit: number;
  coverBulan: number;
  hariSejakJual: number;
  modal: number;
  jenis: "Setop beli" | "Tahan pembelian";
};

/**
 * Sebuah model disebut MATI di satu cabang bila benar-benar tidak bergerak:
 * tidak terjual >= 90 hari, atau rata-rata di bawah 0,5 unit per bulan.
 * Bila sebenarnya laku tetapi stoknya cukup lebih dari batas overstock, itu
 * KELEBIHAN BELI, bukan barang mati: tindakannya menahan pembelian, bukan
 * mencoret model dari katalog.
 */
export const DEAD_MIN_PER_MONTH = 0.5;

/**
 * TP-1. Sebuah cabang disebut lambat untuk satu model bila stoknya cukup lebih
 * dari 8 bulan (params.overstock) atau tidak terjual >= 90 hari. Model di-cut
 * bila >= 80% cabang yang menyetoknya lambat, jadi lambat di satu-dua toko saja
 * tidak cukup.
 */
export function deadStock(ops: Ops, vel: Map<string, Velocity>, minShare = 0.8): DeadRow[] {
  const acc = new Map<string, DeadRow>();
  for (const [b, sku, gdg, rak] of ops.stock) {
    const stok = gdg + rak;
    if (stok <= 0) continue;
    const p = productName(sku);
    if (!p) continue;
    const v = velocityOf(vel, b, sku);
    const cover = v.perBulan > 0 ? stok / v.perBulan : 99;
    const mati = v.hariSejakJual >= 90 || v.perBulan < DEAD_MIN_PER_MONTH;
    const lebih = !mati && cover > params.overstock;
    const d =
      acc.get(sku) ??
      ({
        sku,
        nama: p.name,
        kategori: p.category,
        cabangStok: 0,
        cabangLambat: 0,
        cabangLebih: 0,
        rasio: 0,
        stok: 0,
        unit: 0,
        coverBulan: 0,
        hariSejakJual: 999,
        modal: 0,
        jenis: "Setop beli",
      } as DeadRow);
    d.cabangStok += 1;
    if (mati) d.cabangLambat += 1;
    if (lebih) d.cabangLebih += 1;
    d.stok += stok;
    d.unit += v.unit;
    d.hariSejakJual = Math.min(d.hariSejakJual, v.hariSejakJual);
    acc.set(sku, d);
  }
  return [...acc.values()]
    .map((d) => {
      const p = productName(d.sku)!;
      d.rasio = d.cabangStok ? d.cabangLambat / d.cabangStok : 0;
      d.coverBulan = d.unit > 0 ? d.stok / (d.unit / 12) : 99;
      d.modal = d.stok * p.cost;
      d.jenis = d.rasio >= minShare ? "Setop beli" : "Tahan pembelian";
      return d;
    })
    .filter(
      (d) =>
        d.cabangStok >= 3 &&
        (d.rasio >= minShare || (d.cabangLambat + d.cabangLebih) / d.cabangStok >= minShare),
    )
    .sort((a, b) => b.modal - a.modal);
}

// ---------- TP-3: KPI kepala cabang ----------
export type KpiDef = {
  key: string;
  /** label pendek untuk kolom tabel */
  short: string;
  nama: string;
  bobot: number;
  arah: "naik" | "turun";
  satuan: "persen" | "angka" | "rupiah";
  sumber: string;
  target: string;
};

/** Bobot mengikuti TP-3: capaian = aktual/target (maks 120%), skor = SUM bobot x capaian. */
export const KPI_DEFS: KpiDef[] = [
  {
    key: "penjualan",
    short: "Penjualan",
    nama: "Capaian target penjualan",
    bobot: 0.2,
    arah: "naik",
    satuan: "persen",
    sumber: "t_invoice_header (DPP) vs t_target_cabang.target_penjualan_dpp",
    target: "100% target bulanan",
  },
  {
    key: "laba",
    short: "Laba",
    nama: "Capaian target laba kontribusi",
    bobot: 0.2,
    arah: "naik",
    satuan: "persen",
    sumber: "laba kotor − t_biaya_operasional vs target_laba_kontribusi",
    target: "100% target bulanan",
  },
  {
    key: "margin",
    short: "Margin",
    nama: "Margin kotor",
    bobot: 0.1,
    arah: "naik",
    satuan: "persen",
    sumber: "(DPP − HPP) / DPP dari t_invoice_detail",
    target: "19,7% (Feasibility Study tahun 1)",
  },
  {
    key: "biaya",
    short: "Biaya",
    nama: "Rasio biaya operasional",
    bobot: 0.1,
    arah: "turun",
    satuan: "persen",
    sumber: "t_biaya_operasional / DPP",
    target: "maksimal 13%",
  },
  {
    key: "mati",
    short: "Barang mati",
    nama: "Modal tertahan di barang mati",
    bobot: 0.1,
    arah: "turun",
    satuan: "persen",
    sumber: "t_stok_saldo x HPP untuk model lambat / nilai seluruh persediaan",
    target: "maksimal 10% nilai persediaan",
  },
  {
    key: "opname",
    short: "Opname",
    nama: "Akurasi stok opname",
    bobot: 0.1,
    arah: "naik",
    satuan: "persen",
    sumber: "t_stok_opname: baris tanpa selisih / baris dihitung",
    target: "minimal 99%",
  },
  {
    key: "nps",
    short: "NPS",
    nama: "NPS pelanggan",
    bobot: 0.1,
    arah: "naik",
    satuan: "angka",
    sumber: "t_survei_nps: %promoter − %detractor",
    target: "minimal 50",
  },
  {
    key: "sla",
    short: "SLA keluhan",
    nama: "Keluhan selesai tepat waktu",
    bobot: 0.05,
    arah: "naik",
    satuan: "persen",
    sumber: "t_keluhan_header: waktu_selesai <= target_selesai",
    target: "minimal 95%",
  },
  {
    key: "kas",
    short: "Kas cocok",
    nama: "Hari tanpa selisih kas",
    bobot: 0.05,
    arah: "naik",
    satuan: "persen",
    sumber: "t_setoran_kasir: hari selisih 0 / hari kerja kasir",
    target: "minimal 97%",
  },
];

export const KPI_TARGET: Record<string, number> = {
  penjualan: 1,
  laba: 1,
  margin: 0.197,
  biaya: 0.13,
  mati: 0.1,
  opname: 0.99,
  nps: 50,
  sla: 0.95,
  kas: 0.97,
};

export type BranchKpi = {
  branch: string;
  nilai: Record<string, number>;
  capaian: Record<string, number>;
  skor: number;
  pegawai: number;
  penjualanPerPegawai: number;
};

/** capaian dibatasi 120% supaya satu KPI yang meledak tidak menutupi yang lain. */
const cap = (v: number) => Math.max(0, Math.min(1.2, v));

export function branchKpis(
  ops: Ops,
  db: SalesDb,
  vel: Map<string, Velocity>,
  perBranch: Record<string, { dpp: number; hpp: number; opex: number; laba: number }>,
  targets: Record<string, { sales: number; profit: number }>,
): BranchKpi[] {
  const opn = Object.fromEntries(ops.opname.map((o) => [o[0], o]));
  const nps = Object.fromEntries(ops.nps.map((o) => [o[0], o]));
  const kel = Object.fromEntries(ops.keluhan.map((o) => [o[0], o]));
  const peg = Object.fromEntries(ops.pegawai.map((o) => [o[0], o]));

  // nilai persediaan & porsi barang lambat per cabang
  const stok: Record<string, { total: number; mati: number }> = {};
  for (const [b, sku, gdg, rak] of ops.stock) {
    const p = productName(sku);
    if (!p) continue;
    const nilai = (gdg + rak) * p.cost;
    if (!nilai) continue;
    const v = velocityOf(vel, b, sku);
    const s = (stok[b] ||= { total: 0, mati: 0 });
    s.total += nilai;
    if (v.hariSejakJual >= 90 || v.perBulan < DEAD_MIN_PER_MONTH) s.mati += nilai;
  }
  // hari tanpa selisih kas
  const kas: Record<string, { hari: number; cocok: number }> = {};
  for (const r of ops.cashiers) {
    const k = (kas[r[1]] ||= { hari: 0, cocok: 0 });
    k.hari += 1;
    if (r[7] === 0) k.cocok += 1;
  }

  return Object.keys(perBranch)
    .map((b) => {
      const p = perBranch[b];
      const t = targets[b] ?? { sales: 0, profit: 0 };
      const o = opn[b];
      const nv = nps[b];
      const kv = kel[b];
      const sv = stok[b] ?? { total: 1, mati: 0 };
      const kk = kas[b] ?? { hari: 1, cocok: 1 };
      const npsScore = nv ? ((nv[1] - nv[3]) / Math.max(1, nv[1] + nv[2] + nv[3])) * 100 : 0;
      const nilai: Record<string, number> = {
        penjualan: t.sales ? p.dpp / t.sales : 0,
        laba: t.profit ? p.laba / t.profit : 0,
        margin: p.dpp ? (p.dpp - p.hpp) / p.dpp : 0,
        biaya: p.dpp ? p.opex / p.dpp : 1,
        mati: sv.total ? sv.mati / sv.total : 1,
        opname: o && o[1] ? (o[1] - o[2]) / o[1] : 0,
        nps: npsScore,
        sla: kv && kv[1] ? kv[2] / kv[1] : 0,
        kas: kk.hari ? kk.cocok / kk.hari : 0,
      };
      const capaian: Record<string, number> = {};
      let skor = 0;
      for (const d of KPI_DEFS) {
        const target = KPI_TARGET[d.key];
        const v = nilai[d.key];
        const c = cap(d.arah === "naik" ? v / target : v > 0 ? target / v : 1.2);
        capaian[d.key] = c;
        skor += d.bobot * c;
      }
      const jumlahPegawai = peg[b]?.[1] ?? 0;
      return {
        branch: b,
        nilai,
        capaian,
        skor,
        pegawai: jumlahPegawai,
        penjualanPerPegawai: jumlahPegawai ? p.dpp / jumlahPegawai : 0,
      };
    })
    .sort((a, b) => b.skor - a.skor);
}
