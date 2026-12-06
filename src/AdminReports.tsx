// Laporan tematik per peran, mengikuti sheet Spesifikasi_Laporan database 2027.
// Satu laporan = satu keputusan, bukan satu dasbor untuk semua orang.
//   FL-1 Tutup Kas (kasir)            : uang cocok dengan penjualan?
//   FL-2 Gudang & Rak (staf gudang)   : barang apa dipindah ke rak?
//   SV-1 Evaluasi Kasir (kepala cabang): kasir mana perlu pembinaan?
//   SV-2 Beli Ulang (kepala cabang)   : barang mana dikulak lagi?
//   TP-1 Barang Mati (owner)          : barang mana berhenti dibeli?
//   TP-2/TP-3 KPI Toko (owner)        : toko & kepala cabang terbaik.
import { useMemo, useState } from "react";
import { MONTHS, downloadCsv, serialToDate, type Report, type SalesDb } from "./finance";
import { formatPrice, params } from "./data";
import {
  KPI_DEFS,
  KPI_TARGET,
  agingReport,
  bucketLabels,
  branchKpis,
  cashierScores,
  closingOf,
  deadStock,
  jam,
  reorderReport,
  shelfReport,
  velocityIndex,
  type Ops,
} from "./ops";
import { pnl } from "./finance";
import { profitTargetTable, targetTable, type Plan } from "./plan";

const card = "rounded-2xl border border-slate-200 bg-white";
const th = "px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500";
const td = "px-4 py-2.5 tabular-nums";

const rp = (v: number) => formatPrice(Math.round(v));
const rpShort = (v: number) =>
  Math.abs(v) >= 1e9
    ? `Rp ${(v / 1e9).toFixed(1).replace(".", ",")} M`
    : Math.abs(v) >= 1e6
      ? `Rp ${(v / 1e6).toFixed(1).replace(".", ",")} jt`
      : rp(v);
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d).replace(".", ",")}%`;
const num = (v: number, d = 1) => v.toLocaleString("id-ID", { maximumFractionDigits: d });
const dateLabel = (serial: number) =>
  serialToDate(serial).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function Head({ kode, judul, keputusan }: { kode: string; judul: string; keputusan: string }) {
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="rounded-md bg-[#12285C] px-2 py-1 text-[10px] font-extrabold text-white">
        {kode}
      </span>
      <h2 className="font-heading text-lg font-bold text-[#12285C]">{judul}</h2>
      <p className="w-full text-xs text-slate-500">
        <b>Keputusan yang didukung:</b> {keputusan}
      </p>
    </header>
  );
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "good" | "bad" | "warn";
}) {
  const color =
    tone === "good"
      ? "text-emerald-600"
      : tone === "bad"
        ? "text-red-600"
        : tone === "warn"
          ? "text-amber-600"
          : "text-[#12285C]";
  return (
    <div className={`${card} p-4`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 font-heading text-xl font-extrabold tabular-nums ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

const Badge = ({ text, tone }: { text: string; tone: "good" | "warn" | "bad" }) => (
  <span
    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
      tone === "good"
        ? "bg-emerald-50 text-emerald-700"
        : tone === "warn"
          ? "bg-amber-50 text-amber-800"
          : "bg-red-50 text-red-700"
    }`}
  >
    {text}
  </span>
);

function Rumus({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl bg-[#F4F6FA] p-3 text-[11px] leading-5 text-slate-600">
      <b>Rumus:</b> {children}
    </p>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<[string, string]>;
}) {
  return (
    <label className="text-xs font-semibold text-slate-500">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

const Loading = () => <p className="text-sm text-slate-500">Memuat data operasional…</p>;

// ================= FL-1 Tutup Kas =================
export function ReportTutupKas({
  ops,
  branch,
  kasirId,
}: {
  ops: Ops | null;
  branch?: string;
  /** bila diisi, laporan dikunci ke kasir ini dan pilihan kasir dihilangkan */
  kasirId?: string;
}) {
  const rows = useMemo(
    () =>
      ops
        ? ops.cashiers.filter((r) => (!branch || r[3] === branch) && (!kasirId || r[4] === kasirId))
        : [],
    [ops, branch, kasirId],
  );
  const dates = useMemo(() => [...new Set(rows.map((r) => r[1]))].sort((a, b) => b - a), [rows]);
  const [date, setDate] = useState(0);
  const [pick, setPick] = useState("");
  if (!ops) return <Loading />;
  const serial = date || dates[0];
  const hari = rows.filter((r) => r[1] === serial);
  const pilihan = hari.find((r) => r[0] === pick) ?? hari[0];
  if (!pilihan) return <p className="text-sm text-slate-500">Tidak ada penutupan kas.</p>;
  const c = closingOf(ops, pilihan);
  const kurang = c.selisih < 0;
  const mesin = ops.edc[c.edc];

  return (
    <div className="space-y-5">
      <Head
        kode="FL-1"
        judul={`Tutup Kas ${c.kasir} · ${pilihan[3]}`}
        keputusan="Uang yang ada di laci cocok dengan catatan sistem? Kurang berarti harus ditelusuri sebelum shift ditutup."
      />
      {kasirId && (
        <p className="rounded-xl bg-[#F4F6FA] p-3 text-[11px] leading-5 text-slate-600">
          Anda masuk dengan kode kasir pribadi, jadi laporan ini hanya memuat penutupan kas Anda
          sendiri. Kasir lain tidak bisa dilihat dari akun ini.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="Tanggal"
          value={String(serial)}
          onChange={(v) => {
            setDate(Number(v));
            setPick("");
          }}
          options={dates.slice(0, 120).map((d) => [String(d), dateLabel(d)])}
        />
        <Select
          label={kasirId ? "Shift" : "Kasir & shift"}
          value={pilihan[0]}
          onChange={setPick}
          options={hari.map((r) => [
            r[0],
            kasirId
              ? `Shift ${r[2]} · ${jam(r[16])}-${jam(r[17])}`
              : `${ops.staff[r[4]]?.[0] ?? r[4]} · shift ${r[2]} (${r[3]})`,
          ])}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Shift"
          value={`Shift ${pilihan[2]}`}
          hint={`${c.shift.replace(/^Shift \d+ /, "")} · tutup kas ${jam(pilihan[15])}`}
        />
        <Stat
          label="Jumlah nota"
          value={`${c.lembar} lembar`}
          hint={`Transaksi ${jam(pilihan[16])} - ${jam(pilihan[17])}`}
        />
        <Stat label="Total penjualan" value={rp(c.penjualan)} hint="Seluruh cara bayar" />
        <Stat
          label={kurang ? "Kas kurang" : c.selisih > 0 ? "Kas lebih" : "Selisih kas"}
          value={rp(Math.abs(c.selisih))}
          tone={kurang ? "bad" : c.selisih > 0 ? "warn" : "good"}
          hint={
            kurang
              ? "Telusuri: hitung ulang laci, cek nota batal & kembalian"
              : c.selisih > 0
                ? "Lebih boleh, cukup dicatat di berita acara"
                : "Cocok, uang boleh disetor"
          }
        />
      </div>

      <section className={`${card} overflow-hidden`}>
        <h3 className="px-4 pt-4 font-heading text-sm font-bold text-[#12285C]">Rincian bayar</h3>
        <p className="px-4 pb-3 pt-1 text-[11px] text-slate-500">
          Tunai dicocokkan dengan uang fisik di laci; non tunai dengan slip settlement EDC{" "}
          {mesin ? `${c.edc} (meja ${mesin[1]}, ${mesin[2]})` : c.edc} dan mutasi rekening.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>Cara bayar</th>
                <th className={`${th} text-right`}>Nilai</th>
                <th className={`${th} text-right`}>Lembar nota</th>
                <th className={`${th} text-right`}>Persentase</th>
                <th className={`${th} text-right`}>Nilai slip bukti</th>
                <th className={`${th} text-right`}>Selisih</th>
              </tr>
            </thead>
            <tbody>
              {c.methods.map((m) => {
                const beda = m[4] - m[2];
                return (
                  <tr key={m[0]} className="border-t border-slate-100">
                    <td className="px-4 py-2.5 font-semibold text-slate-700">{m[0]}</td>
                    <td className={`${td} text-right`}>{rp(m[2])}</td>
                    <td className={`${td} text-right`}>{m[1]} lembar</td>
                    <td className={`${td} text-right text-slate-500`}>
                      {c.penjualan ? pct(m[2] / c.penjualan, 0) : "0%"}
                    </td>
                    <td className={`${td} text-right text-slate-500`}>{rp(m[4])}</td>
                    <td
                      className={`${td} text-right ${beda ? "font-bold text-red-600" : "text-slate-400"}`}
                    >
                      {beda ? rp(beda) : "0"}
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t-2 border-slate-200 bg-[#F4F6FA] font-bold">
                <td className="px-4 py-2.5">TOTAL</td>
                <td className={`${td} text-right`}>{rp(c.penjualan)}</td>
                <td className={`${td} text-right`}>{c.lembar} lembar</td>
                <td className={`${td} text-right`}>100%</td>
                <td className={`${td} text-right`}>
                  {rp(c.methods.reduce((s2, m) => s2 + m[4], 0))}
                </td>
                <td className={`${td} text-right ${c.selisihBukti ? "text-red-600" : ""}`}>
                  {c.selisihBukti ? rp(c.selisihBukti) : "0"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${card} p-5`}>
        <h3 className="font-heading text-sm font-bold text-[#12285C]">Berita acara tutup kas</h3>
        <div className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {(
            [
              ["Modal kas awal", pilihan[8], false],
              ["Penjualan tunai", pilihan[9], false],
              ["Kas akhir seharusnya", c.kasSeharusnya, true],
              ["Tunai fisik dihitung", c.kasFisik, true],
              ["Selisih", c.selisih, true],
              ["Setoran ke bank", pilihan[13], false],
            ] as Array<[string, number, boolean]>
          ).map(([k, v, tebal]) => (
            <div
              key={k}
              className="flex items-center justify-between gap-4 border-b border-slate-100 py-1.5"
            >
              <dt className="text-slate-500">{k}</dt>
              <dd
                className={`tabular-nums ${
                  k === "Selisih" && v !== 0
                    ? "font-bold text-red-600"
                    : tebal
                      ? "font-bold text-[#12285C]"
                      : "font-semibold text-[#12285C]"
                }`}
              >
                {k === "Selisih" && v > 0 ? "+" : ""}
                {rp(v)}
              </dd>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <Rumus>
            kas akhir seharusnya = modal kas awal + penjualan tunai. Selisih = tunai fisik dihitung
            − kas akhir seharusnya. Angka yang dulu diberi judul "tunai" sebenarnya kas akhir,
            karena sudah termasuk modal kas awal; keduanya kini dipisah. Jumlah lembar nota per cara
            bayar dipakai untuk mencocokkan struk yang diserahkan ke finance.
          </Rumus>
        </div>
      </section>
    </div>
  );
}

// ================= FL-2 Gudang & Rak =================
export function ReportGudang({
  ops,
  db,
  branch,
}: {
  ops: Ops | null;
  db: SalesDb | null;
  branch?: string;
}) {
  const [pilih, setPilih] = useState(branch ?? "");
  const vel = useMemo(() => (db ? velocityIndex(db.rows) : new Map()), [db]);
  const cabang = useMemo(() => (ops ? [...new Set(ops.stock.map((s) => s[0]))].sort() : []), [ops]);
  const aktif = branch ?? (pilih || cabang[0]);
  const rows = useMemo(() => (ops && aktif ? shelfReport(ops, aktif, vel) : []), [ops, aktif, vel]);
  if (!ops || !db) return <Loading />;
  const pindah = rows.filter((r) => r.pindah > 0);
  const lambat = rows.filter((r) => r.speed === "Lambat" && r.gdg + r.rak > 0);
  const kosong = rows.filter((r) => r.gdg + r.rak === 0);

  return (
    <div className="space-y-5">
      <Head
        kode="FL-2"
        judul={`Gudang & Rak Display · Cabang ${aktif ?? ""}`}
        keputusan="Barang apa yang hari ini harus dipindah dari gudang ke rak toko, dan barang mana yang sudah lama tidak bergerak."
      />
      {!branch && (
        <div className="max-w-xs">
          <Select
            label="Cabang"
            value={aktif}
            onChange={setPilih}
            options={cabang.map((c) => [c, c])}
          />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Model disimpan" value={String(rows.length)} hint="Gudang + rak display" />
        <Stat
          label="Perlu dipindah ke rak"
          value={String(pindah.length)}
          tone={pindah.length ? "warn" : "good"}
          hint={`${pindah.reduce((s, r) => s + r.pindah, 0)} unit`}
        />
        <Stat
          label="Rak & gudang kosong"
          value={String(kosong.length)}
          tone="bad"
          hint="Tidak bisa dijual"
        />
        <Stat
          label="Barang lambat"
          value={String(lambat.length)}
          hint="Tidak terjual lebih dari 90 hari"
        />
      </div>

      <section className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h3 className="font-heading text-sm font-bold text-[#12285C]">
            Daftar pindah barang ke rak ({pindah.length})
          </h3>
          <button
            onClick={() =>
              downloadCsv(`pindah-rak-${aktif}.csv`, [
                [
                  "Kode",
                  "Nama",
                  "Kode rak display",
                  "Minimum rak",
                  "Kode rak gudang",
                  "Stok gudang",
                  "Stok rak",
                  "Pindahkan",
                  "Kecepatan",
                ],
                ...pindah.map((r) => [
                  r.sku,
                  r.nama,
                  r.rakDisplay,
                  r.minimum,
                  r.rakGudang,
                  r.gdg,
                  r.rak,
                  r.pindah,
                  r.speed,
                ]),
              ])
            }
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#12285C]"
          >
            Unduh daftar
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>Kode</th>
                <th className={th}>Nama barang</th>
                <th className={th}>Kode rak display</th>
                <th className={`${th} text-right`}>Min. rak</th>
                <th className={th}>Kode rak gudang</th>
                <th className={`${th} text-right`}>Stok gudang</th>
                <th className={`${th} text-right`}>Stok rak</th>
                <th className={`${th} text-right`}>Pindahkan</th>
                <th className={th}>Kecepatan</th>
              </tr>
            </thead>
            <tbody>
              {pindah.slice(0, 60).map((r) => (
                <tr key={r.sku} className="border-t border-slate-100">
                  <td className={`${td} font-semibold text-[#12285C]`}>{r.sku}</td>
                  <td className="px-4 py-2.5">{r.nama}</td>
                  <td className="px-4 py-2.5 font-semibold text-[#2a78d6]">
                    {r.rakDisplay || "-"}
                  </td>
                  <td className={`${td} text-right text-slate-500`}>{r.minimum}</td>
                  <td className="px-4 py-2.5 text-slate-600">{r.rakGudang || "-"}</td>
                  <td className={`${td} text-right`}>{r.gdg}</td>
                  <td className={`${td} text-right ${r.rak === 0 ? "font-bold text-red-600" : ""}`}>
                    {r.rak}
                  </td>
                  <td className={`${td} text-right font-bold text-[#FF7A1A]`}>{r.pindah}</td>
                  <td className="px-4 py-2.5">
                    <Badge
                      text={r.speed}
                      tone={r.speed === "Cepat" ? "good" : r.speed === "Normal" ? "warn" : "bad"}
                    />
                  </td>
                </tr>
              ))}
              {!pindah.length && (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-sm text-slate-500">
                    Semua rak sudah terisi minimum. Tidak ada yang perlu dipindah.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="p-4">
          <Rumus>
            pindahkan ke rak bila saldo rak &lt; display minimum dan gudang masih ada. Display
            minimum 2 unit untuk barang cepat (terjual ≤ 30 hari lalu), 1 unit untuk lainnya.
            Kecepatan dari hari sejak terakhir terjual di cabang ini: ≤30 cepat, ≤90 normal, &gt;90
            lambat. Kode rak display dan kode rak gudang diambil dari tabel posisi rak, sehingga
            staf tahu persis barang diambil dari rak mana dan ditaruh di rak mana.
          </Rumus>
        </div>
      </section>

      <section className={`${card} overflow-hidden`}>
        <h3 className="px-4 pt-4 font-heading text-sm font-bold text-[#12285C]">
          Barang lama tidak bergerak ({lambat.length})
        </h3>
        <p className="px-4 pb-3 pt-1 text-[11px] text-slate-500">
          Laporkan ke kepala cabang. Staf gudang tidak memutuskan beli atau tidak.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>Kode</th>
                <th className={th}>Nama barang</th>
                <th className={th}>Kode rak</th>
                <th className={`${th} text-right`}>Stok</th>
                <th className={`${th} text-right`}>Hari sejak terjual</th>
                <th className={`${th} text-right`}>Rata-rata / bulan</th>
              </tr>
            </thead>
            <tbody>
              {lambat.slice(0, 25).map((r) => (
                <tr key={r.sku} className="border-t border-slate-100">
                  <td className={`${td} font-semibold text-[#12285C]`}>{r.sku}</td>
                  <td className="px-4 py-2.5">{r.nama}</td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {r.rakDisplay || r.rakGudang || "-"}
                  </td>
                  <td className={`${td} text-right`}>{r.gdg + r.rak}</td>
                  <td className={`${td} text-right font-bold text-red-600`}>
                    {r.hariSejakJual >= 999 ? "belum pernah" : r.hariSejakJual}
                  </td>
                  <td className={`${td} text-right text-slate-500`}>{num(r.perBulan, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ================= SV-1 Evaluasi Kasir =================
export function ReportEvaluasiKasir({ ops, branch }: { ops: Ops | null; branch?: string }) {
  const [bulan, setBulan] = useState("all");
  const months = bulan === "all" ? [...Array(12).keys()] : [Number(bulan)];
  const scores = useMemo(
    () => (ops ? cashierScores(ops, branch ?? null, months) : []),
    [ops, branch, bulan],
  );
  if (!ops) return <Loading />;
  const ceroboh = scores.filter((s) => s.kategori === "Ceroboh");
  const totalKurang = scores.reduce((s, c) => s + c.kurang, 0);

  return (
    <div className="space-y-5">
      <Head
        kode="SV-1"
        judul="Evaluasi Kasir"
        keputusan="Kasir mana yang teliti dan mana yang perlu pembinaan, berdasarkan frekuensi selisih kas, bukan kesan."
      />
      <div className="max-w-xs">
        <Select
          label="Periode"
          value={bulan}
          onChange={setBulan}
          options={[
            ["all", "Setahun 2027"],
            ...MONTHS.map((m, i) => [String(i), m] as [string, string]),
          ]}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Kasir dinilai"
          value={String(scores.length)}
          hint={branch ?? "Seluruh cabang"}
        />
        <Stat
          label="Perlu pembinaan"
          value={String(ceroboh.length)}
          tone={ceroboh.length ? "bad" : "good"}
          hint="Kategori ceroboh"
        />
        <Stat
          label="Total kas kurang"
          value={rpShort(totalKurang)}
          tone={totalKurang ? "bad" : "good"}
        />
        <Stat
          label="Shift tanpa selisih"
          value={pct(
            1 -
              scores.reduce((s, c) => s + c.hariSelisih, 0) /
                Math.max(
                  1,
                  scores.reduce((s, c) => s + c.hari, 0),
                ),
            1,
          )}
          tone="good"
        />
      </div>

      <section className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h3 className="font-heading text-sm font-bold text-[#12285C]">
            Peringkat kasir (paling sering selisih di atas)
          </h3>
          <button
            onClick={() =>
              downloadCsv(`evaluasi-kasir-${branch ?? "semua"}.csv`, [
                [
                  "Kasir",
                  "Cabang",
                  "Shift ditutup",
                  "Nota",
                  "Penjualan",
                  "Hari selisih",
                  "% selisih",
                  "Kas kurang",
                  "Kas lebih",
                  "Salah metode",
                  "Rata tutup kas",
                  "Kategori",
                ],
                ...scores.map((s) => [
                  s.nama,
                  s.cabang,
                  s.hari,
                  s.nota,
                  Math.round(s.penjualan),
                  s.hariSelisih,
                  (s.rasio * 100).toFixed(1),
                  s.kurang,
                  s.lebih,
                  s.salahMetode,
                  jam(s.rataJam),
                  s.kategori,
                ]),
              ])
            }
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#12285C]"
          >
            Unduh CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>Kasir</th>
                <th className={th}>Cabang</th>
                <th className={`${th} text-right`}>Shift ditutup</th>
                <th className={`${th} text-right`}>Nota</th>
                <th className={`${th} text-right`}>Nota/hari</th>
                <th className={`${th} text-right`}>Penjualan</th>
                <th className={`${th} text-right`}>Hari selisih</th>
                <th className={`${th} text-right`}>% selisih</th>
                <th className={`${th} text-right`}>Kas kurang</th>
                <th className={`${th} text-right`}>Salah metode</th>
                <th className={`${th} text-right`}>Rata tutup kas</th>
                <th className={th}>Kategori</th>
              </tr>
            </thead>
            <tbody>
              {scores.slice(0, 40).map((s) => (
                <tr key={s.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-semibold text-[#12285C]">{s.nama}</td>
                  <td className="px-4 py-2.5 text-slate-500">{s.cabang}</td>
                  <td className={`${td} text-right`}>{s.hari}</td>
                  <td className={`${td} text-right`}>{s.nota.toLocaleString("id-ID")}</td>
                  <td className={`${td} text-right text-slate-500`}>{num(s.notaPerHari)}</td>
                  <td className={`${td} text-right`}>{rpShort(s.penjualan)}</td>
                  <td className={`${td} text-right`}>{s.hariSelisih}</td>
                  <td className={`${td} text-right font-bold`}>{pct(s.rasio)}</td>
                  <td
                    className={`${td} text-right ${s.kurang ? "text-red-600" : "text-slate-400"}`}
                  >
                    {s.kurang ? rp(s.kurang) : "-"}
                  </td>
                  <td
                    className={`${td} text-right ${s.salahMetode ? "font-bold text-amber-600" : "text-slate-400"}`}
                  >
                    {s.salahMetode || "-"}
                  </td>
                  <td className={`${td} text-right text-slate-500`}>{jam(s.rataJam)}</td>
                  <td className="px-4 py-2.5">
                    <Badge
                      text={s.kategori}
                      tone={
                        s.kategori === "Teliti"
                          ? "good"
                          : s.kategori === "Perlu dibina"
                            ? "warn"
                            : "bad"
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-4">
          <Rumus>
            frekuensi selisih = shift berselisih / shift yang ditutup. Teliti &lt; 3%, perlu dibina
            3-10%, ceroboh &gt; 10% atau total kas kurang &gt; Rp500.000. Kolom salah metode
            menghitung berapa kali rincian cara bayar tidak cocok dengan slip buktinya, misalnya
            transaksi debit dicatat sebagai kredit. Kolom rata tutup kas memakai jam setoran
            dicatat, untuk melihat kasir yang selalu menutup kas terlalu malam.
          </Rumus>
        </div>
      </section>
    </div>
  );
}

// ================= SV-2 Beli Ulang =================
export function ReportBeliUlang({
  ops,
  db,
  branch,
}: {
  ops: Ops | null;
  db: SalesDb | null;
  branch?: string;
}) {
  const [pilih, setPilih] = useState(branch ?? "");
  const vel = useMemo(() => (db ? velocityIndex(db.rows) : new Map()), [db]);
  const cabang = useMemo(() => (ops ? [...new Set(ops.stock.map((s) => s[0]))].sort() : []), [ops]);
  const aktif = branch ?? (pilih || cabang[0]);
  const rows = useMemo(
    () => (ops && aktif ? reorderReport(ops, aktif, vel) : []),
    [ops, aktif, vel],
  );
  if (!ops || !db) return <Loading />;
  const beli = rows.filter((r) => r.keputusan === "Beli ulang");
  const jangan = rows.filter((r) => r.keputusan === "Jangan beli");

  return (
    <div className="space-y-5">
      <Head
        kode="SV-2"
        judul="Barang Hampir Habis: Beli Ulang atau Tidak"
        keputusan="Barang mana yang dikulak lagi minggu ini. Stok menipis saja bukan alasan membeli; barang yang tidak laku justru dibiarkan habis."
      />
      {!branch && (
        <div className="max-w-xs">
          <Select
            label="Cabang"
            value={aktif}
            onChange={setPilih}
            options={cabang.map((c) => [c, c])}
          />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Perlu dibeli ulang" value={String(beli.length)} tone="warn" />
        <Stat
          label="Nilai pembelian"
          value={rpShort(beli.reduce((s, r) => s + r.nilai, 0))}
          hint="Harga beli x saran qty"
        />
        <Stat
          label="Jangan dibeli"
          value={String(jangan.length)}
          tone="bad"
          hint="Menipis tapi tidak laku"
        />
        <Stat
          label="Lead time + cover"
          value={`${params.leadTime} + ${params.coverTarget} bulan`}
          hint="Dari sheet Parameter"
        />
      </div>

      <section className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h3 className="font-heading text-sm font-bold text-[#12285C]">
            Usulan pembelian cabang {aktif}
          </h3>
          <button
            onClick={() =>
              downloadCsv(`beli-ulang-${aktif}.csv`, [
                [
                  "Kode",
                  "Nama",
                  "Stok",
                  "Rata-rata/bulan",
                  "Stok cukup (bulan)",
                  "Titik pesan",
                  "Saran beli",
                  "Nilai",
                  "Keputusan",
                  "Alasan",
                ],
                ...rows.map((r) => [
                  r.sku,
                  r.nama,
                  r.stok,
                  r.perBulan.toFixed(2),
                  r.cover > 90 ? "-" : r.cover.toFixed(1),
                  r.titikPesan.toFixed(1),
                  r.saran,
                  Math.round(r.nilai),
                  r.keputusan,
                  r.alasan,
                ]),
              ])
            }
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#12285C]"
          >
            Unduh daftar kulakan
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>Kode</th>
                <th className={th}>Nama barang</th>
                <th className={`${th} text-right`}>Stok</th>
                <th className={`${th} text-right`}>Jual/bulan</th>
                <th className={`${th} text-right`}>Cukup (bln)</th>
                <th className={`${th} text-right`}>Titik pesan</th>
                <th className={`${th} text-right`}>Saran beli</th>
                <th className={th}>Keputusan</th>
                <th className={th}>Alasan</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 60).map((r) => (
                <tr key={r.sku} className="border-t border-slate-100">
                  <td className={`${td} font-semibold text-[#12285C]`}>{r.sku}</td>
                  <td className="px-4 py-2.5">{r.nama}</td>
                  <td className={`${td} text-right`}>{r.stok}</td>
                  <td className={`${td} text-right`}>{num(r.perBulan, 2)}</td>
                  <td className={`${td} text-right`}>{r.cover > 90 ? "-" : num(r.cover)}</td>
                  <td className={`${td} text-right text-slate-500`}>{num(r.titikPesan)}</td>
                  <td className={`${td} text-right font-bold text-[#FF7A1A]`}>{r.saran || "-"}</td>
                  <td className="px-4 py-2.5">
                    <Badge
                      text={r.keputusan}
                      tone={
                        r.keputusan === "Beli ulang"
                          ? "good"
                          : r.keputusan === "Pantau"
                            ? "warn"
                            : "bad"
                      }
                    />
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{r.alasan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-4">
          <Rumus>
            stok cukup (bulan) = stok / rata-rata jual per bulan. Titik pesan ulang = rata-rata per
            bulan × (lead time {params.leadTime} bulan + cadangan 0,5 bulan). Saran beli = rata-rata
            per bulan × (lead time + target cover {params.coverTarget} bulan) − stok. BELI hanya
            bila stok cukup &lt; lead time + cover <b>dan</b> rata-rata jual ≥ 0,5 unit/bulan{" "}
            <b>dan</b> terakhir terjual ≤ 30 hari.
          </Rumus>
        </div>
      </section>
    </div>
  );
}

// ================= SV-5 Aging Stock =================
export function ReportAging({ ops, branch }: { ops: Ops | null; branch?: string }) {
  const [pilih, setPilih] = useState(branch ?? "");
  const cabang = useMemo(() => (ops ? [...new Set(ops.stock.map((s) => s[0]))].sort() : []), [ops]);
  const aktif = branch ?? (pilih || cabang[0]);
  const rows = useMemo(() => (ops && aktif ? agingReport(ops, aktif) : []), [ops, aktif]);
  if (!ops) return <Loading />;
  const label = bucketLabels(ops);
  const totalQty = [0, 1, 2, 3].map((i) => rows.reduce((s2, r) => s2 + r.qty[i], 0));
  const totalNilai = [0, 1, 2, 3].map((i) => rows.reduce((s2, r) => s2 + r.nilai[i], 0));
  const nilaiSemua = totalNilai.reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="space-y-5">
      <Head
        kode="SV-5"
        judul={`Umur Stok (Aging) · Cabang ${aktif ?? ""}`}
        keputusan="Berapa modal yang tertahan di barang yang sudah lama menganggur, dan barang mana yang perlu didiskon atau diretur ke supplier sebelum nilainya makin turun."
      />
      {!branch && (
        <div className="max-w-xs">
          <Select
            label="Cabang"
            value={aktif}
            onChange={setPilih}
            options={cabang.map((c) => [c, c])}
          />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {label.map((l, i) => (
          <Stat
            key={l}
            label={l}
            value={rpShort(totalNilai[i])}
            tone={i === 3 ? "bad" : i === 2 ? "warn" : undefined}
            hint={`${totalQty[i].toLocaleString("id-ID")} unit · ${pct(totalNilai[i] / nilaiSemua, 0)} nilai persediaan`}
          />
        ))}
      </div>

      <section className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h3 className="font-heading text-sm font-bold text-[#12285C]">
            Umur persediaan per model ({rows.length} model)
          </h3>
          <button
            onClick={() =>
              downloadCsv(`aging-stock-${aktif}.csv`, [
                ["Kode", "Nama barang", "Lokasi rak", ...label, "Total unit", "Nilai (Rp)"],
                ...rows.map((r) => [
                  r.sku,
                  r.nama,
                  r.rak,
                  ...r.qty,
                  r.total,
                  Math.round(r.nilaiTotal),
                ]),
                [],
                [
                  "Total per kelompok umur",
                  "",
                  "",
                  ...totalNilai.map((v) => Math.round(v)),
                  "",
                  Math.round(nilaiSemua),
                ],
              ])
            }
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#12285C]"
          >
            Unduh CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>Kode / nama barang</th>
                <th className={th}>Lokasi</th>
                {label.map((l) => (
                  <th key={l} className={`${th} text-right`}>
                    {l}
                  </th>
                ))}
                <th className={`${th} text-right`}>Nilai (Rp)</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 40).map((r) => (
                <tr key={r.sku} className="border-t border-slate-100">
                  <td className="px-4 py-2.5">
                    <span className="font-semibold text-[#12285C]">{r.sku}</span>
                    <span className="block text-xs text-slate-500">{r.nama}</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{r.rak || "-"}</td>
                  {r.qty.map((q, i) => (
                    <td
                      key={i}
                      className={`${td} text-right ${
                        i === 3 && q > 0
                          ? "font-bold text-red-600"
                          : i === 2 && q > 0
                            ? "text-amber-600"
                            : ""
                      }`}
                    >
                      {q || "-"}
                    </td>
                  ))}
                  <td className={`${td} text-right font-semibold`}>{rpShort(r.nilaiTotal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-[#F4F6FA] font-bold">
                <td className="px-4 py-2.5" colSpan={2}>
                  Total per kelompok umur
                </td>
                {totalNilai.map((v, i) => (
                  <td key={i} className={`${td} text-right ${i === 3 ? "text-red-600" : ""}`}>
                    {rpShort(v)}
                  </td>
                ))}
                <td className={`${td} text-right`}>{rpShort(nilaiSemua)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="p-4">
          <Rumus>
            umur dihitung dari tanggal terima tiap lot penerimaan sampai 31 Desember 2027, memakai
            urutan FIFO. Angka pada kolom umur adalah jumlah unit, baris paling bawah adalah nilai
            rupiahnya. Barang pada kolom &gt; {ops.buckets[2]} hari adalah yang paling berisiko:
            nilai jualnya terus turun sementara modalnya sudah terpakai, jadi di sinilah keputusan
            diskon atau retur ke supplier diambil.
          </Rumus>
        </div>
      </section>
    </div>
  );
}

// ================= TP-1 Barang Mati =================
export function ReportBarangMati({ ops, db }: { ops: Ops | null; db: SalesDb | null }) {
  const [ambang, setAmbang] = useState("0.8");
  const vel = useMemo(() => (db ? velocityIndex(db.rows) : new Map()), [db]);
  const rows = useMemo(() => (ops ? deadStock(ops, vel, Number(ambang)) : []), [ops, vel, ambang]);
  if (!ops || !db) return <Loading />;
  const cut = rows.filter((r) => r.jenis === "Setop beli");
  const tahan = rows.filter((r) => r.jenis === "Tahan pembelian");
  const modal = cut.reduce((s, r) => s + r.modal, 0);

  return (
    <div className="space-y-5">
      <Head
        kode="TP-1"
        judul="Barang Mati: Setop Dibeli Lagi"
        keputusan="Model mana yang dihentikan dari daftar pembelian pusat. Lambat di satu dua toko tidak dihitung; harus lambat di hampir semua toko yang menyetoknya."
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Setop beli (barang mati)"
          value={String(cut.length)}
          tone={cut.length ? "bad" : "good"}
          hint="Tidak bergerak di hampir semua toko"
        />
        <Stat label="Modal mati tertahan" value={rpShort(modal)} hint="Stok x harga beli" />
        <Stat
          label="Tahan pembelian"
          value={String(tahan.length)}
          tone="warn"
          hint="Laku, tapi stok kelebihan"
        />
        <Select
          label="Ambang cabang lambat"
          value={ambang}
          onChange={setAmbang}
          options={[
            ["0.6", "≥ 60% cabang"],
            ["0.8", "≥ 80% cabang (standar)"],
            ["1", "100% cabang"],
          ]}
        />
      </div>

      <section className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h3 className="font-heading text-sm font-bold text-[#12285C]">
            Model bermasalah: setop beli atau tahan pembelian
          </h3>
          <button
            onClick={() =>
              downloadCsv("barang-mati.csv", [
                [
                  "Kode",
                  "Nama",
                  "Kategori",
                  "Cabang menyetok",
                  "Cabang tidak bergerak",
                  "% cabang tidak bergerak",
                  "Keputusan",
                  "Stok",
                  "Terjual 2027",
                  "Stok cukup (bulan)",
                  "Modal tertahan",
                ],
                ...rows.map((r) => [
                  r.sku,
                  r.nama,
                  r.kategori,
                  r.cabangStok,
                  r.cabangLambat,
                  (r.rasio * 100).toFixed(0),
                  r.jenis,
                  r.stok,
                  r.unit,
                  r.coverBulan > 90 ? "-" : r.coverBulan.toFixed(1),
                  Math.round(r.modal),
                ]),
              ])
            }
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#12285C]"
          >
            Unduh CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>Kode</th>
                <th className={th}>Nama model</th>
                <th className={th}>Kategori</th>
                <th className={`${th} text-right`}>Cabang menyetok</th>
                <th className={`${th} text-right`}>Cabang tidak gerak</th>
                <th className={th}>Keputusan</th>
                <th className={`${th} text-right`}>Stok</th>
                <th className={`${th} text-right`}>Terjual 2027</th>
                <th className={`${th} text-right`}>Cukup (bln)</th>
                <th className={`${th} text-right`}>Modal tertahan</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.sku} className="border-t border-slate-100">
                  <td className={`${td} font-semibold text-[#12285C]`}>{r.sku}</td>
                  <td className="px-4 py-2.5">{r.nama}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{r.kategori}</td>
                  <td className={`${td} text-right`}>{r.cabangStok}</td>
                  <td className={`${td} text-right font-bold text-red-600`}>
                    {r.cabangLambat} ({pct(r.rasio, 0)})
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge text={r.jenis} tone={r.jenis === "Setop beli" ? "bad" : "warn"} />
                  </td>
                  <td className={`${td} text-right`}>{r.stok}</td>
                  <td className={`${td} text-right`}>{r.unit}</td>
                  <td className={`${td} text-right`}>
                    {r.coverBulan > 90 ? "-" : num(r.coverBulan)}
                  </td>
                  <td className={`${td} text-right font-bold`}>{rpShort(r.modal)}</td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center text-sm text-slate-500">
                    Tidak ada model yang lambat di hampir semua cabang pada ambang ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="p-4">
          <Rumus>
            satu cabang disebut <b>tidak bergerak</b> untuk sebuah model bila di cabang itu model
            tersebut tidak terjual ≥ 90 hari atau rata-rata di bawah 0,5 unit per bulan.{" "}
            <b>Setop beli</b> bila cabang tidak bergerak / cabang yang menyetok ≥{" "}
            {pct(Number(ambang), 0)}. <b>Tahan pembelian</b> bila modelnya sebenarnya laku tetapi
            stoknya cukup lebih dari 8 bulan di porsi cabang yang sama besar; itu masalah kelebihan
            beli, bukan barang mati, jadi modelnya tetap dijual sambil pembelian dihentikan
            sementara. Model harus disetok minimal 3 cabang supaya satu dua toko tidak menentukan.
            Modal tertahan = stok × harga beli.
          </Rumus>
        </div>
      </section>
    </div>
  );
}

// ================= TP-2 & TP-3 KPI Toko =================
export function ReportKpiToko({
  ops,
  db,
  report,
  plan,
}: {
  ops: Ops | null;
  db: SalesDb | null;
  report: Report | null;
  plan: Plan | null;
}) {
  const vel = useMemo(() => (db ? velocityIndex(db.rows) : new Map()), [db]);
  const data = useMemo(() => {
    if (!ops || !db || !report || !plan) return null;
    const months = [...Array(12).keys()];
    const tSales = targetTable(plan);
    const tProfit = profitTargetTable(plan);
    const perBranch: Record<string, { dpp: number; hpp: number; opex: number; laba: number }> = {};
    const targets: Record<string, { sales: number; profit: number }> = {};
    for (const b of report.branches) {
      const p = pnl(report, [b], months);
      perBranch[b] = {
        dpp: p.dpp,
        hpp: p.hpp,
        opex: p.opex.total,
        laba: p.operatingProfit,
      };
      targets[b] = {
        sales: (tSales[b] ?? []).reduce((s, x) => s + x, 0),
        profit: (tProfit[b] ?? []).reduce((s, x) => s + x, 0),
      };
    }
    return branchKpis(ops, db, vel, perBranch, targets);
  }, [ops, db, report, plan, vel]);

  if (!data) return <Loading />;
  const fmt = (key: string, v: number) =>
    key === "nps" ? num(v, 0) : pct(v, key === "penjualan" || key === "laba" ? 0 : 1);

  return (
    <div className="space-y-5">
      <Head
        kode="TP-2 / TP-3"
        judul="Toko Terbaik & KPI Kepala Cabang"
        keputusan="Peringkat toko yang adil untuk bonus, promosi, dan pembinaan. Bukan hanya siapa yang omzetnya besar, tapi siapa yang mengelola margin, persediaan, kas, dan pelanggan."
      />

      <section className={`${card} overflow-hidden`}>
        <h3 className="px-4 pt-4 font-heading text-sm font-bold text-[#12285C]">
          Papan peringkat 2027
        </h3>
        <p className="px-4 pb-3 pt-1 text-[11px] text-slate-500">
          Skor = Σ (bobot × capaian). Capaian dibatasi 120% supaya satu KPI yang meledak tidak
          menutupi KPI lain yang buruk.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>#</th>
                <th className={th}>Cabang</th>
                <th className={`${th} text-right`}>Skor</th>
                {KPI_DEFS.map((d) => (
                  <th key={d.key} className={`${th} text-right`} title={d.nama}>
                    {d.short}
                  </th>
                ))}
                <th className={`${th} text-right`}>Penjualan/pegawai</th>
              </tr>
            </thead>
            <tbody>
              {data.map((k, i) => (
                <tr key={k.branch} className="border-t border-slate-100">
                  <td className={`${td} text-slate-400`}>{i + 1}</td>
                  <td className="px-4 py-2.5 font-semibold text-[#12285C]">{k.branch}</td>
                  <td className={`${td} text-right font-bold`}>
                    <span
                      className={
                        k.skor >= 1
                          ? "text-emerald-600"
                          : k.skor >= 0.9
                            ? "text-amber-600"
                            : "text-red-600"
                      }
                    >
                      {pct(k.skor, 0)}
                    </span>
                  </td>
                  {KPI_DEFS.map((d) => (
                    <td
                      key={d.key}
                      className={`${td} text-right ${
                        k.capaian[d.key] >= 1
                          ? "text-emerald-600"
                          : k.capaian[d.key] >= 0.9
                            ? "text-slate-600"
                            : "text-red-600"
                      }`}
                      title={`capaian ${pct(k.capaian[d.key], 0)}`}
                    >
                      {fmt(d.key, k.nilai[d.key])}
                    </td>
                  ))}
                  <td className={`${td} text-right text-slate-500`}>
                    {rpShort(k.penjualanPerPegawai)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${card} overflow-hidden`}>
        <h3 className="px-4 pt-4 font-heading text-sm font-bold text-[#12285C]">
          Rancangan KPI: bobot, target, dan data yang dibutuhkan
        </h3>
        <p className="px-4 pb-3 pt-1 text-[11px] text-slate-500">
          Empat sudut pandang balanced scorecard: keuangan 50%, persediaan 20%, pelanggan 15%,
          proses & kepatuhan 15%. Semua KPI harus bisa ditarik otomatis dari tabel, tanpa penilaian
          subjektif.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-[#F4F6FA]">
              <tr>
                <th className={th}>KPI</th>
                <th className={`${th} text-right`}>Bobot</th>
                <th className={th}>Arah</th>
                <th className={th}>Target</th>
                <th className={th}>Data yang dibutuhkan</th>
              </tr>
            </thead>
            <tbody>
              {KPI_DEFS.map((d) => (
                <tr key={d.key} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-2.5 font-semibold text-[#12285C]">{d.nama}</td>
                  <td className={`${td} text-right font-bold`}>{pct(d.bobot, 0)}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">
                    {d.arah === "naik" ? "Makin tinggi makin baik" : "Makin rendah makin baik"}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{d.target}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{d.sumber}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-slate-200 bg-[#F4F6FA] font-bold">
                <td className="px-4 py-2.5">Total</td>
                <td className={`${td} text-right`}>
                  {pct(
                    KPI_DEFS.reduce((s, d) => s + d.bobot, 0),
                    0,
                  )}
                </td>
                <td colSpan={3} />
              </tr>
            </tbody>
          </table>
        </div>
        <div className="p-4">
          <Rumus>
            capaian KPI naik = aktual / target; KPI turun = target / aktual (biaya, barang mati).
            Dibatasi maksimal 120%. Skor akhir = Σ (bobot × capaian). Target{" "}
            {Object.entries(KPI_TARGET)
              .slice(0, 3)
              .map(([k, v]) => `${k} ${k === "nps" ? v : pct(v, 0)}`)
              .join(", ")}
            , dan seterusnya seperti kolom target di atas.
          </Rumus>
        </div>
      </section>
    </div>
  );
}
