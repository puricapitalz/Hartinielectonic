// Tab admin tambahan: Stok, Pelanggan, Faktur, Rekonsiliasi (database Excel vs web).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { loadExcelCustomers, type Customer } from "./auth";
import {
  RESALEABLE_REASONS,
  addReceipt,
  useLiveStock,
  useReceipts,
  voidReceipt,
  type StockReceipt,
} from "./stock";
import { categories, formatPrice, params, pointsFor, products, tierFor } from "./data";

const card = "rounded-2xl border border-slate-200 bg-white";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-[#F4F6FA] p-4">
      <p className="text-[11px] font-bold uppercase tracking-[.08em] text-slate-500">{label}</p>
      <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#12285C]">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

function Pager({
  page,
  pages,
  setPage,
  total,
}: {
  page: number;
  pages: number;
  setPage: (n: number) => void;
  total: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
      <span>
        {total} • halaman {page + 1} dari {pages}
      </span>
      <div className="flex gap-2">
        <button
          disabled={page === 0}
          onClick={() => setPage(page - 1)}
          className="min-h-10 rounded-xl border border-slate-200 px-4 font-bold text-[#12285C] disabled:opacity-40"
        >
          Sebelumnya
        </button>
        <button
          disabled={page >= pages - 1}
          onClick={() => setPage(page + 1)}
          className="min-h-10 rounded-xl border border-slate-200 px-4 font-bold text-[#12285C] disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}

// ---------- STOK ----------
const STOCK_STYLE: Record<string, string> = {
  HABIS: "bg-red-50 text-red-700",
  KRITIS: "bg-orange-50 text-orange-700",
  MENIPIS: "bg-amber-50 text-amber-800",
  AMAN: "bg-emerald-50 text-emerald-700",
  OVERSTOCK: "bg-blue-50 text-blue-700",
};
const STOCK_ORDER = ["HABIS", "KRITIS", "MENIPIS", "AMAN", "OVERSTOCK"];

const dateId = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** Formulir penerimaan barang. Hanya Kepala Cabang yang melihat dan memakainya. */
function ReceiveForm({ branch }: { branch: string }) {
  const live = useLiveStock();
  const today = new Date().toISOString().slice(0, 10);
  const [q, setQ] = useState("");
  const [sku, setSku] = useState("");
  const [qty, setQty] = useState("");
  const [date, setDate] = useState(today);
  const [supplier, setSupplier] = useState("");
  const [docNo, setDocNo] = useState("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState("");
  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle || sku) return [];
    return products
      .filter((p) => `${p.id} ${p.name} ${p.brand}`.toLowerCase().includes(needle))
      .slice(0, 6);
  }, [q, sku]);
  const picked = products.find((p) => p.id === sku);
  const n = Number(qty);
  const valid =
    !!picked && Number.isInteger(n) && n > 0 && !!docNo.trim() && !!date && date <= today;
  const reset = () => {
    setQ("");
    setSku("");
    setQty("");
    setSupplier("");
    setDocNo("");
    setNote("");
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || !picked) return;
        addReceipt({
          sku: picked.id,
          qty: n,
          date,
          supplier: supplier.trim() || picked.supplier,
          docNo: docNo.trim(),
          note: note.trim() || undefined,
          branch,
        });
        setDone(
          `${n.toLocaleString("id-ID")} unit ${picked.name} dicatat. Stok kini ${(live[picked.id].stock + n).toLocaleString("id-ID")} unit.`,
        );
        reset();
      }}
      className={`${card} grid gap-3 p-5`}
    >
      <div>
        <h3 className="font-heading font-bold text-[#12285C]">Terima barang dari supplier</h3>
        <p className="text-xs text-slate-500">
          Dicatat oleh Kepala Cabang {branch}. Stok langsung bertambah, dan penerimaan bisa
          dibatalkan selama stoknya belum terpakai.
        </p>
      </div>
      <div className="relative">
        <input
          id="grn-search"
          value={picked ? `${picked.id} • ${picked.name}` : q}
          onChange={(e) => {
            setSku("");
            setQ(e.target.value);
            setDone("");
          }}
          className="field"
          placeholder="Cari SKU atau nama produk"
          aria-label="Produk yang diterima"
          autoComplete="off"
        />
        {matches.length > 0 && (
          <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            {matches.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSku(p.id);
                    setSupplier(p.supplier);
                  }}
                  className="flex w-full items-center justify-between gap-3 p-3 text-left text-sm hover:bg-slate-50"
                >
                  <span className="min-w-0 truncate">
                    <b className="text-[#12285C]">{p.name}</b>
                    <span className="ml-2 text-xs text-slate-400">{p.id}</span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">
                    stok {live[p.id].stock.toLocaleString("id-ID")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          id="grn-qty"
          value={qty}
          onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
          className="field"
          inputMode="numeric"
          placeholder="Jumlah unit"
          aria-label="Jumlah unit"
        />
        <input
          id="grn-date"
          type="date"
          max={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="field"
          aria-label="Tanggal terima"
        />
        <input
          id="grn-doc"
          value={docNo}
          onChange={(e) => setDocNo(e.target.value)}
          className="field"
          placeholder="No. surat jalan / faktur"
          aria-label="Nomor surat jalan"
        />
        <input
          id="grn-supplier"
          value={supplier}
          onChange={(e) => setSupplier(e.target.value)}
          className="field"
          placeholder="Supplier"
          aria-label="Supplier"
        />
      </div>
      <input
        id="grn-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="field"
        placeholder="Catatan (opsional), mis. kondisi kardus"
        aria-label="Catatan"
      />
      {picked && (
        <p className="text-xs text-slate-500">
          Stok kini {live[picked.id].stock.toLocaleString("id-ID")} unit
          {n > 0 && (
            <b className="text-[#12285C]">
              {" "}
              → {(live[picked.id].stock + n).toLocaleString("id-ID")} unit
            </b>
          )}{" "}
          • minimum {picked.stockMin.toLocaleString("id-ID")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!valid}
          className="min-h-11 rounded-xl bg-[#FF7A1A] px-6 text-sm font-bold text-white disabled:opacity-40"
        >
          Catat penerimaan
        </button>
        {done && (
          <p role="status" className="text-xs font-bold text-emerald-700">
            {done}
          </p>
        )}
      </div>
    </form>
  );
}

function ReceiptHistory({ branch, canVoid }: { branch?: string; canVoid: boolean }) {
  const receipts = useReceipts();
  const live = useLiveStock();
  const list = receipts.filter((r) => !branch || r.branch === branch);
  const [error, setError] = useState("");
  const nameOf = (sku: string) => products.find((p) => p.id === sku)?.name ?? sku;
  if (!list.length)
    return (
      <p className={`${card} p-5 text-sm text-slate-500`}>
        Belum ada penerimaan barang yang dicatat dari website.
      </p>
    );
  return (
    <div className="space-y-2">
      {error && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
          {error}
        </p>
      )}
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-[#F4F6FA] text-xs text-slate-500">
            <tr>
              <th className="p-3">Tanggal</th>
              <th className="p-3">Produk</th>
              <th className="p-3 text-right">Jumlah</th>
              <th className="p-3">Surat jalan</th>
              <th className="p-3">Supplier</th>
              <th className="p-3">Cabang</th>
              <th className="p-3">Status</th>
              {canVoid && <th className="p-3 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {list.map((r: StockReceipt) => (
              <tr
                key={r.id}
                className={`border-t border-slate-100 tabular-nums ${r.voided ? "opacity-50" : ""}`}
              >
                <td className="p-3 text-xs text-slate-500">{dateId(r.date)}</td>
                <td className="max-w-[240px] p-3">
                  <strong className="block truncate text-[#12285C]">{nameOf(r.sku)}</strong>
                  <span className="text-xs text-slate-400">
                    {r.id} • {r.sku}
                    {r.note ? ` • ${r.note}` : ""}
                  </span>
                </td>
                <td className="p-3 text-right font-bold">+{r.qty.toLocaleString("id-ID")}</td>
                <td className="p-3">{r.docNo}</td>
                <td className="p-3 text-slate-500">{r.supplier}</td>
                <td className="p-3 text-slate-500">{r.branch}</td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${r.voided ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}
                  >
                    {r.voided ? "Dibatalkan" : "Diterima"}
                  </span>
                </td>
                {canVoid && (
                  <td className="p-3 text-right">
                    {!r.voided && (
                      <button
                        onClick={() => {
                          if (live[r.sku].stock - r.qty < 0) {
                            setError(
                              `Tidak bisa dibatalkan: ${r.qty} unit dari penerimaan ini sudah terjual, stok akan jadi minus.`,
                            );
                            return;
                          }
                          setError("");
                          voidReceipt(r.id);
                        }}
                        className="min-h-9 px-2 text-xs font-bold text-[#FF7A1A]"
                      >
                        Batalkan
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminStock({ branch, role }: { branch?: string; role?: string }) {
  const [status, setStatus] = useState("Semua");
  const [cat, setCat] = useState("Semua");
  const [q, setQ] = useState("");
  const live = useLiveStock();
  const rows = products.map((p) => ({ p, s: live[p.id] }));
  const count = (st: string) => rows.filter((r) => r.s.status === st).length;
  const list = rows
    .filter(
      ({ p, s }) =>
        (status === "Semua" || s.status === status) &&
        (cat === "Semua" || p.category === cat) &&
        (!q || `${p.id} ${p.name} ${p.brand}`.toLowerCase().includes(q.toLowerCase())),
    )
    .sort(
      (a, b) =>
        STOCK_ORDER.indexOf(a.s.status) - STOCK_ORDER.indexOf(b.s.status) || a.s.cover - b.s.cover,
    );
  const reorderCost = rows.reduce((t, { p, s }) => t + s.reorder * p.cost, 0);
  const stockValue = rows.reduce((t, { p, s }) => t + s.stock * p.cost, 0);
  const out = rows.reduce((t, r) => t + r.s.out, 0);
  const back = rows.reduce((t, r) => t + r.s.back, 0);
  const received = rows.reduce((t, r) => t + r.s.received, 0);
  return (
    <div className="space-y-5">
      {role === "kacab" && branch && <ReceiveForm branch={branch} />}
      <p className="text-xs leading-5 text-slate-500">
        Titik awal: “Stok Akhir” sheet Stok Inventory per 31 Desember 2027. Stok kini = stok awal −
        unit pesanan web + penerimaan barang supplier + unit retur yang masih layak jual (alasan:{" "}
        {RESALEABLE_REASONS.join(", ").toLowerCase()}). Barang retur rusak tidak kembali ke stok
        jual. Status dan order ulang memakai rumus Excel: cukup &lt; {params.coverTarget} bulan =
        menipis, ≥ {params.overstock} bulan = overstock, order ulang = rata-rata jual × (
        {params.coverTarget} + {params.leadTime} bulan lead time) − stok. Stok dikelola terpusat
        untuk seluruh cabang{branch ? `, termasuk ${branch}` : ""}.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {STOCK_ORDER.map((st) => (
          <button
            key={st}
            onClick={() => setStatus(status === st ? "Semua" : st)}
            className="text-left"
          >
            <Stat
              label={st}
              value={`${count(st)} SKU`}
              hint={status === st ? "filter aktif" : undefined}
            />
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Keluar (pesanan web)" value={`${out.toLocaleString("id-ID")} unit`} />
        <Stat label="Masuk (supplier)" value={`${received.toLocaleString("id-ID")} unit`} />
        <Stat label="Masuk (retur layak jual)" value={`${back.toLocaleString("id-ID")} unit`} />
        <Stat label="Nilai stok (harga beli)" value={formatPrice(stockValue)} />
        <Stat label="Estimasi biaya order ulang" value={formatPrice(reorderCost)} />
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <input
          id="stock-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="field"
          placeholder="Cari SKU / produk"
          aria-label="Cari produk"
        />
        <select
          id="stock-cat"
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="field"
          aria-label="Kategori"
        >
          <option>Semua</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          id="stock-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="field"
          aria-label="Status stok"
        >
          {["Semua", ...STOCK_ORDER].map((st) => (
            <option key={st}>{st}</option>
          ))}
        </select>
      </div>
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead className="bg-[#F4F6FA] text-xs text-slate-500">
            <tr>
              <th className="p-3">Produk</th>
              <th className="p-3 text-right">Stok Excel</th>
              <th className="p-3 text-right">Keluar web</th>
              <th className="p-3 text-right">Masuk supplier</th>
              <th className="p-3 text-right">Retur masuk</th>
              <th className="p-3 text-right">Stok kini</th>
              <th className="p-3 text-right">Minimum</th>
              <th className="p-3 text-right">Cukup (bulan)</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Order ulang</th>
            </tr>
          </thead>
          <tbody>
            {list.map(({ p, s }) => (
              <tr key={p.id} className="border-t border-slate-100 tabular-nums">
                <td className="max-w-[260px] p-3">
                  <strong className="block truncate text-[#12285C]">{p.name}</strong>
                  <span className="text-xs text-slate-400">
                    {p.id} • {p.category} • {p.supplier}
                  </span>
                </td>
                <td className="p-3 text-right text-slate-500">{s.base.toLocaleString("id-ID")}</td>
                <td className="p-3 text-right">
                  {s.out ? `−${s.out.toLocaleString("id-ID")}` : "-"}
                </td>
                <td className="p-3 text-right">
                  {s.received ? `+${s.received.toLocaleString("id-ID")}` : "-"}
                </td>
                <td className="p-3 text-right">
                  {s.back ? `+${s.back.toLocaleString("id-ID")}` : "-"}
                </td>
                <td className="p-3 text-right font-bold">{s.stock.toLocaleString("id-ID")}</td>
                <td className="p-3 text-right">{p.stockMin.toLocaleString("id-ID")}</td>
                <td className="p-3 text-right">
                  {s.cover.toLocaleString("id-ID", { maximumFractionDigits: 1 })}
                </td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STOCK_STYLE[s.status]}`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="p-3 text-right">
                  {s.reorder > 0 ? (
                    <>
                      <b>{s.reorder.toLocaleString("id-ID")} unit</b>
                      <span className="block text-xs text-slate-400">
                        {formatPrice(s.reorder * p.cost)}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="p-6 text-sm text-slate-500">Tidak ada produk.</p>}
      </div>
      <div className="space-y-2">
        <h3 className="font-heading font-bold text-[#12285C]">Riwayat penerimaan barang</h3>
        <ReceiptHistory branch={branch} canVoid={role === "kacab"} />
      </div>
    </div>
  );
}

// ---------- PELANGGAN ----------
function readAccounts(): Customer[] {
  try {
    return JSON.parse(localStorage.getItem("hartini.accounts") || "[]");
  } catch {
    return [];
  }
}

export function AdminCustomers({ branch }: { branch?: string }) {
  const [excel, setExcel] = useState<Customer[] | null>(null);
  const [q, setQ] = useState("");
  const [tier, setTier] = useState("Semua");
  const [page, setPage] = useState(0);
  useEffect(() => {
    loadExcelCustomers()
      .then(setExcel)
      .catch(() => setExcel([]));
  }, []);
  useEffect(() => setPage(0), [q, tier]);
  const all = useMemo(() => {
    // akun web menggantikan baris database dengan ID yang sama (pelanggan lama yang terhubung Google)
    const own = readAccounts();
    const ids = new Set(own.map((c) => c.id));
    return [...own, ...(excel ?? []).filter((c) => !ids.has(c.id))].filter(
      (c) => !branch || c.branch === branch,
    );
  }, [excel, branch]);
  const list = all.filter(
    (c) =>
      (tier === "Semua" || tierFor(c.baseTotal) === tier) &&
      (!q || `${c.id} ${c.name} ${c.city} ${c.email}`.toLowerCase().includes(q.toLowerCase())),
  );
  const PAGE = 25;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  if (!excel) return <div className="skeleton h-64 rounded-2xl" />;
  return (
    <div className="space-y-5">
      <p className="text-xs leading-5 text-slate-500">
        Sumber: sheet “Pelanggan” ditambah akun baru yang mendaftar lewat Google di website. Tingkat
        member: Silver mulai {formatPrice(params.tiers[1].min)}, Gold mulai{" "}
        {formatPrice(params.tiers[2].min)}, Platinum mulai {formatPrice(params.tiers[3].min)} total
        belanja; 1 poin per {formatPrice(params.rpPerPoint)}.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat
          label="Total pelanggan"
          value={all.length.toLocaleString("id-ID")}
          hint={branch ? `cabang asal ${branch}` : "seluruh cabang"}
        />
        {params.tiers.map((t) => (
          <button
            key={t.name}
            onClick={() => setTier(tier === t.name ? "Semua" : t.name)}
            className="text-left"
          >
            <Stat
              label={t.name}
              value={all
                .filter((c) => tierFor(c.baseTotal) === t.name)
                .length.toLocaleString("id-ID")}
              hint={tier === t.name ? "filter aktif" : undefined}
            />
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          id="cust-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="field"
          placeholder="Cari ID, nama, kota, email"
          aria-label="Cari pelanggan"
        />
        <select
          id="cust-tier"
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          className="field"
          aria-label="Tingkat member"
        >
          {["Semua", ...params.tiers.map((t) => t.name)].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-[#F4F6FA] text-xs text-slate-500">
            <tr>
              <th className="p-3">Pelanggan</th>
              <th className="p-3">Cabang asal</th>
              <th className="p-3">Tipe</th>
              <th className="p-3">Tier</th>
              <th className="p-3 text-right">Total belanja</th>
              <th className="p-3 text-right">Poin</th>
              <th className="p-3">Terakhir belanja</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(page * PAGE, page * PAGE + PAGE).map((c) => (
              <tr key={c.id} className="border-t border-slate-100 tabular-nums">
                <td className="p-3">
                  <strong className="block text-[#12285C]">{c.name}</strong>
                  <span className="text-xs text-slate-400">
                    {c.id} • {c.city}
                    {c.source === "google" && " • akun baru via Google"}
                    {c.googleLinked && ` • terhubung Google (${c.email})`}
                  </span>
                </td>
                <td className="p-3 text-slate-500">{c.branch}</td>
                <td className="p-3 text-slate-500">{c.type}</td>
                <td className="p-3 font-bold">{tierFor(c.baseTotal)}</td>
                <td className="p-3 text-right">{formatPrice(c.baseTotal)}</td>
                <td className="p-3 text-right">{pointsFor(c.baseTotal).toLocaleString("id-ID")}</td>
                <td className="p-3 text-xs text-slate-500">
                  {c.lastPurchase ? new Date(c.lastPurchase).toLocaleDateString("id-ID") : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager
        page={page}
        pages={pages}
        setPage={setPage}
        total={`${list.length.toLocaleString("id-ID")} pelanggan`}
      />
    </div>
  );
}

// ---------- FAKTUR ----------
/** Satu baris sheet Invoice: [no invoice (PK), id pelanggan, nama sales, cabang]. */
type InvoiceRow = [string, string, string, string];

export function AdminInvoices({ branch }: { branch?: string }) {
  const [all, setAll] = useState<InvoiceRow[] | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/invoices-2027.json`)
      .then((r) => r.json() as Promise<InvoiceRow[]>)
      .then(setAll)
      .catch(() => setAll([]));
  }, []);
  useEffect(() => setPage(0), [q]);
  const scoped = useMemo(
    () => (all ?? []).filter((r) => !branch || r[3] === branch),
    [all, branch],
  );
  const needle = q.trim().toLowerCase();
  const list = needle
    ? scoped.filter((r) => `${r[0]} ${r[1]} ${r[2]}`.toLowerCase().includes(needle))
    : scoped;
  const PAGE = 25;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  if (!all) return <div className="skeleton h-64 rounded-2xl" />;
  return (
    <div className="space-y-5">
      <p className="text-xs leading-5 text-slate-500">
        Sumber: sheet “Invoice” (14.775 faktur penjualan, cicilan, dan layanan). Nomor invoice
        adalah kunci utama, tidak ada yang kembar. Nama sales tidak ada di sheet Invoice, jadi
        diambil dari sheet “Data Penjualan 2027” lewat kolom No Referensi.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat
          label="Jumlah faktur"
          value={scoped.length.toLocaleString("id-ID")}
          hint={branch ? `cabang ${branch}` : "seluruh cabang"}
        />
        <Stat
          label="Pelanggan tertagih"
          value={new Set(scoped.map((r) => r[1])).size.toLocaleString("id-ID")}
        />
        <Stat
          label="Sales terlibat"
          value={new Set(scoped.map((r) => r[2])).size.toLocaleString("id-ID")}
        />
      </div>
      <input
        id="inv-q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="field"
        placeholder="Cari nomor invoice, ID pelanggan, atau nama sales"
        aria-label="Cari faktur"
      />
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-[#F4F6FA] text-xs text-slate-500">
            <tr>
              <th className="p-3">Nomor Invoice</th>
              <th className="p-3">ID Pelanggan</th>
              <th className="p-3">Nama Sales</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(page * PAGE, page * PAGE + PAGE).map((r) => (
              <tr key={r[0]} className="border-t border-slate-100 tabular-nums">
                <td className="p-3 font-bold text-[#12285C]">{r[0]}</td>
                <td className="p-3 text-slate-600">{r[1]}</td>
                <td className="p-3 text-slate-600">{r[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="p-6 text-sm text-slate-500">Faktur tidak ditemukan.</p>}
      </div>
      <Pager
        page={page}
        pages={pages}
        setPage={setPage}
        total={`${list.length.toLocaleString("id-ID")} faktur`}
      />
    </div>
  );
}

// ---------- REKONSILIASI ----------
type Recon = {
  doubleInvoice: { count: number; ppn: number };
  noInvoice: { count: number; omzet: number; ppn: number };
  ppnInvoice: number;
  ppnShould: number;
  returns: { claims: number; done: number; inProcess: number; omzet: number; hpp: number };
  shippingCityFee: { count: number; total: number; fee: number };
  cancelledOrders: { count: number; header: number; lines: number; lineTotal: number };
  catalog: { web: number; excel: number };
  oldestBranch: { name: string; opened: string };
};

const n = (v: number) => v.toLocaleString("id-ID");
const M = (v: number) => `Rp${(v / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
const jt = (v: number) => `Rp${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt`;

export function AdminRecon() {
  const [r, setR] = useState<Recon | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/recon-2027.json`)
      .then((x) => x.json())
      .then(setR)
      .catch(() => setR(null));
  }, []);
  if (!r) return <div className="skeleton h-64 rounded-2xl" />;
  const top = [...products].sort((a, b) => b.sold - a.sold).slice(0, 2);
  const items: Array<{
    area: string;
    title: string;
    finding: ReactNode;
    impact: ReactNode;
    action: ReactNode;
    web: "Diperbaiki di web" | "Perlu koreksi di Excel";
  }> = [
    {
      area: "Pajak",
      title: "Faktur ganda untuk transaksi cicilan",
      finding: (
        <>
          {n(r.doubleInvoice.count)} transaksi cicilan punya dua invoice sekaligus (jenis
          “Penjualan” dan “Cicilan”), keduanya mencatat PPN.
        </>
      ),
      impact: (
        <>
          PPN tercatat dua kali sebesar <b>{M(r.doubleInvoice.ppn)}</b>.
        </>
      ),
      action: (
        <>
          Faktur “Cicilan” cukup sebagai dokumen penagihan ke mitra pembiayaan tanpa PPN; PPN hanya
          di faktur “Penjualan”.
        </>
      ),
      web: "Perlu koreksi di Excel",
    },
    {
      area: "Pajak",
      title: "Transaksi ritel tanpa invoice",
      finding: (
        <>
          {n(r.noInvoice.count)} transaksi ritel senilai {M(r.noInvoice.omzet)} tidak punya invoice
          sama sekali.
        </>
      ),
      impact: (
        <>
          PPN sekitar <b>{M(r.noInvoice.ppn)}</b> tidak tercatat. Gabungan dengan temuan 1: PPN di
          invoice {M(r.ppnInvoice)}, seharusnya sekitar {M(r.ppnShould)}.
        </>
      ),
      action: (
        <>Terbitkan faktur untuk semua penjualan (termasuk ritel tunai), satu faktur per nota.</>
      ),
      web: "Perlu koreksi di Excel",
    },
    {
      area: "Penjualan",
      title: "Retur belum mengurangi omzet",
      finding: (
        <>
          Dasbor sebelumnya menulis retur Rp0, padahal sheet klaim mencatat {r.returns.claims} klaim
          refund/retur ({r.returns.done} selesai, {r.returns.inProcess} masih proses).
        </>
      ),
      impact: (
        <>
          Omzet bersih terlalu tinggi <b>{jt(r.returns.omzet)}</b>; HPP ikut berkurang{" "}
          {jt(r.returns.hpp)} karena barang kembali.
        </>
      ),
      action: (
        <>
          Sekarang tab Retur & Laporan Keuangan membaca sheet klaim; hanya klaim Selesai yang
          dihitung.
        </>
      ),
      web: "Diperbaiki di web",
    },
    {
      area: "Katalog",
      title: "Angka “terjual” tidak cocok",
      finding: (
        <>
          Situs menampilkan angka terjual buatan. Contoh: mesin cuci tertulis ribuan unit, padahal
          di database hanya puluhan sampai ratusan.
        </>
      ),
      impact: (
        <>
          Produk “terlaris” di situs bukan yang terlaris. Di database:{" "}
          {top.map((p) => `${p.name} (${n(p.sold)} unit)`).join(" dan ")}.
        </>
      ),
      action: <>Angka terjual, rating, dan urutan terlaris kini dari sheet Analisis Produk.</>,
      web: "Diperbaiki di web",
    },
    {
      area: "Katalog",
      title: "Katalog hanya sebagian",
      finding: (
        <>
          Situs hanya menampilkan {r.catalog.web} produk, database berisi {r.catalog.excel} SKU.
        </>
      ),
      impact: <>Sebagian besar produk tidak bisa dibeli online.</>,
      action: (
        <>
          Katalog kini memuat seluruh {r.catalog.excel} SKU, lengkap dengan stok dan status dari
          sheet Stok Inventory.
        </>
      ),
      web: "Diperbaiki di web",
    },
    {
      area: "Pengiriman",
      title: "Janji gratis ongkir bertentangan dengan tagihan",
      finding: (
        <>
          Situs menjanjikan gratis ongkir hingga 20 km, tetapi database mencatat{" "}
          {n(r.shippingCityFee.count)} tagihan “Pengiriman Dalam Kota”{" "}
          {formatPrice(r.shippingCityFee.fee)}.
        </>
      ),
      impact: <>Total tagihan {jt(r.shippingCityFee.total)} yang tidak sesuai janji di situs.</>,
      action: (
        <>
          Situs kini memakai tarif resmi dari sheet Layanan Purna Jual (dalam kota, luar kota, antar
          pulau). Ambil di toko tetap gratis.
        </>
      ),
      web: "Diperbaiki di web",
    },
    {
      area: "Layanan",
      title: "Order layanan batal masih bernilai",
      finding: (
        <>
          {n(r.cancelledOrders.count)} order layanan dibatalkan bernilai Rp0 di header, tetapi{" "}
          {n(r.cancelledOrders.lines)} baris detailnya masih bernilai{" "}
          {jt(r.cancelledOrders.lineTotal)}.
        </>
      ),
      impact: (
        <>Pendapatan layanan bisa terhitung lebih tinggi jika laporan memakai sheet detail.</>
      ),
      action: (
        <>Nolkan subtotal detail atau beri kolom status batal di sheet Detail Transaksi Layanan.</>
      ),
      web: "Perlu koreksi di Excel",
    },
    {
      area: "Profil",
      title: "Tahun berdiri tidak cocok",
      finding: (
        <>
          Situs menyebut berdiri sejak 1998, cabang tertua di database ({r.oldestBranch.name})
          dibuka {new Date(r.oldestBranch.opened).getFullYear()}.
        </>
      ),
      impact: <>Bisa dipertanyakan saat presentasi.</>,
      action: (
        <>
          Halaman Tentang Kami kini menjelaskan: usaha keluarga sejak 1998, toko pertama pindah ke
          format cabang modern di Jakarta pada 2012.
        </>
      ),
      web: "Diperbaiki di web",
    },
  ];
  const fixed = items.filter((i) => i.web === "Diperbaiki di web").length;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Temuan" value={String(items.length)} />
        <Stat label="Sudah diperbaiki di web" value={String(fixed)} />
        <Stat
          label="Perlu koreksi di Excel"
          value={String(items.length - fixed)}
          hint="sumber data, bukan tampilan web"
        />
      </div>
      <ol className="grid gap-3">
        {items.map((it, i) => (
          <li key={it.title} className={`${card} grid gap-3 p-5 lg:grid-cols-[240px_1fr]`}>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.08em] text-slate-500">
                {i + 1}. {it.area}
              </p>
              <h3 className="mt-1 font-heading font-bold text-[#12285C]">{it.title}</h3>
              <span
                className={`mt-2 inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${it.web === "Diperbaiki di web" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}
              >
                {it.web}
              </span>
            </div>
            <dl className="grid gap-2 text-sm leading-6 text-slate-700 sm:grid-cols-3">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-[.06em] text-slate-400">
                  Temuan
                </dt>
                <dd>{it.finding}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-[.06em] text-slate-400">
                  Dampak
                </dt>
                <dd>{it.impact}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-[.06em] text-slate-400">
                  Tindak lanjut
                </dt>
                <dd>{it.action}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
      <p className="text-[11px] text-slate-500">
        Angka dihitung ulang otomatis dari Excel oleh scripts/build_data.py. PPN “seharusnya” =
        omzet seluruh penjualan × {params.ppn * 100}/{100 + params.ppn * 100} ditambah PPN invoice
        layanan.
      </p>
    </div>
  );
}
