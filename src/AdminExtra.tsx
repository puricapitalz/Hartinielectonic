// Tab admin tambahan: Stok, Pelanggan, Faktur, Rekonsiliasi (database Excel vs web).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { loadExcelCustomers, type Customer } from "./auth";
import { isActive, setProductActive, useProductStatus } from "./products";
import {
  RESALEABLE_REASONS,
  addReceipt,
  useLiveStock,
  useReceipts,
  voidReceipt,
  type StockReceipt,
} from "./stock";
import {
  branches,
  categories,
  customerLabel,
  formatPrice,
  params,
  pointsFor,
  products,
  tierFor,
} from "./data";
import { downloadCsv, serialToDate } from "./finance";
import { X } from "lucide-react";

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
                  <strong className="block text-[#12285C]">{customerLabel(c.name, c.type)}</strong>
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

// ---------- PRODUK (SUB-KATEGORI & ATRIBUT) ----------
export function AdminProducts({ canEdit }: { canEdit: boolean }) {
  const status = useProductStatus();
  const live = useLiveStock();
  const [cat, setCat] = useState("Semua");
  const [sub, setSub] = useState("Semua");
  const [aktif, setAktif] = useState("Semua");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [cat, sub, aktif, q]);
  useEffect(() => setSub("Semua"), [cat]);
  const subs = useMemo(
    () =>
      [
        ...new Set(
          products.filter((p) => cat === "Semua" || p.category === cat).map((p) => p.subcategory),
        ),
      ].sort(),
    [cat],
  );
  const needle = q.trim().toLowerCase();
  const list = products.filter(
    (p) =>
      (cat === "Semua" || p.category === cat) &&
      (sub === "Semua" || p.subcategory === sub) &&
      (aktif === "Semua" || (aktif === "Aktif") === isActive(p, status)) &&
      (!needle ||
        `${p.id} ${p.name} ${p.brand} ${p.color} ${p.subcategory}`.toLowerCase().includes(needle)),
  );
  const PAGE = 25;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const nonaktif = products.filter((p) => !isActive(p, status)).length;
  return (
    <div className="space-y-5">
      <p className="text-xs leading-5 text-slate-500">
        Sub-kategori dan atribut dibentuk dari sheet Master Produk: kolom Sub-Kategori dipakai bila
        terisi (hanya 13 SKU energi), selebihnya diturunkan dari nama produk. Atribut seperti RAM,
        jumlah pintu kulkas, kapasitas, ukuran layar, dan daya diurai dari nama dan kolom
        Spesifikasi. <b>Warna adalah data contoh</b> karena database Excel tidak punya kolom warna.
        Barang nonaktif tidak muncul di katalog toko dan tidak bisa dibeli.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Jumlah SKU" value={products.length.toLocaleString("id-ID")} />
        <Stat
          label="Sub-kategori"
          value={String(new Set(products.map((p) => p.subcategory)).size)}
        />
        <Stat label="Aktif dijual" value={(products.length - nonaktif).toLocaleString("id-ID")} />
        <Stat
          label="Nonaktif"
          value={nonaktif.toLocaleString("id-ID")}
          hint={canEdit ? "bisa diubah di tabel" : "diatur direktur"}
        />
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input
          id="prod-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="field"
          placeholder="Cari SKU, nama, merek, warna"
          aria-label="Cari produk"
        />
        <select
          id="prod-cat"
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
          id="prod-sub"
          value={sub}
          onChange={(e) => setSub(e.target.value)}
          className="field"
          aria-label="Sub-kategori"
        >
          <option>Semua</option>
          {subs.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          id="prod-active"
          value={aktif}
          onChange={(e) => setAktif(e.target.value)}
          className="field"
          aria-label="Status jual"
        >
          {["Semua", "Aktif", "Nonaktif"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="bg-[#F4F6FA] text-xs text-slate-500">
            <tr>
              <th className="p-3">Produk</th>
              <th className="p-3">Kategori</th>
              <th className="p-3">Sub-kategori</th>
              <th className="p-3">Warna</th>
              <th className="p-3">Atribut</th>
              <th className="p-3 text-right">Stok</th>
              <th className="p-3">Status jual</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(page * PAGE, page * PAGE + PAGE).map((p) => {
              const on = isActive(p, status);
              return (
                <tr key={p.id} className={`border-t border-slate-100 ${on ? "" : "opacity-60"}`}>
                  <td className="max-w-[260px] p-3">
                    <strong className="block truncate text-[#12285C]">{p.name}</strong>
                    <span className="text-xs text-slate-400">
                      {p.id} · {p.brand}
                    </span>
                  </td>
                  <td className="p-3 text-slate-500">{p.category}</td>
                  <td className="p-3 font-semibold text-slate-700">{p.subcategory}</td>
                  <td className="p-3 text-slate-500">{p.color}</td>
                  <td className="max-w-[260px] p-3 text-xs text-slate-500">
                    {p.attrs.length ? p.attrs.map(([l, v]) => `${l}: ${v}`).join(" · ") : "-"}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {(live[p.id]?.stock ?? p.stock).toLocaleString("id-ID")}
                  </td>
                  <td className="p-3">
                    {canEdit ? (
                      <button
                        onClick={() => setProductActive(p.id, !on)}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${on ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                      >
                        {on ? "Aktif" : "Nonaktif"}
                      </button>
                    ) : (
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${on ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                      >
                        {on ? "Aktif" : "Nonaktif"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length === 0 && <p className="p-6 text-sm text-slate-500">Produk tidak ditemukan.</p>}
      </div>
      <Pager
        page={page}
        pages={pages}
        setPage={setPage}
        total={`${list.length.toLocaleString("id-ID")} produk`}
      />
    </div>
  );
}

// ---------- FAKTUR ----------
/**
 * Satu faktur lengkap dari sheet Invoice (kunci utama: nomor invoice).
 * [0] no invoice, [1] id pelanggan, [2] nama pelanggan, [3] nama sales, [4] cabang,
 * [5] jenis, [6] tgl (serial), [7] jatuh tempo, [8] tgl kirim|null, [9] via,
 * [10] status bayar, [11] metode, [12] no faktur pajak, [13] total, [14] DPP,
 * [15] PPN, [16] baris barang, [17] tipe pelanggan, [18] total bruto,
 * [19] total diskon, [20] potongan poin, [21] potongan voucher, [22] subtotal,
 * [23] tarif PPN, [24] faktor DPP nilai lain, [25] poin diperoleh, [26] shift.
 * Baris barang: [kode, nama, qty, harga, diskon %, nilai diskon, total].
 */
type InvoiceLine = [string, string, number, number, number, number, number];
type InvoiceRow = [
  string,
  string,
  string,
  string,
  string,
  string,
  number,
  number,
  number | null,
  string,
  string,
  string,
  string,
  number,
  number,
  number,
  InvoiceLine[],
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
];

const tgl = (serial: number | null) =>
  serial == null
    ? "-"
    : serialToDate(serial).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });

/** Faktur siap cetak, mengikuti format kertas faktur: kepala, baris barang, total. */
function FakturView({ inv, onClose }: { inv: InvoiceRow; onClose: () => void }) {
  const cabang = branches.find((b) => b.branch === inv[4]);
  const field = (label: string, value: string) => (
    <div className="flex gap-2">
      <span className="w-24 shrink-0 text-slate-500">{label}</span>
      <span className="font-semibold text-[#0F1B33]">: {value}</span>
    </div>
  );
  const exportCsv = () => {
    const rows: Array<Array<string | number>> = [
      ["FAKTUR HARTINI ELECTRONIC"],
      ["Nomor Invoice", inv[0]],
      ["Tanggal", tgl(inv[6])],
      ["Nama Pelanggan", customerLabel(inv[2], inv[17])],
      ["ID Pelanggan", inv[1]],
      ["Tanggal Kirim", tgl(inv[8])],
      ["Via", inv[9]],
      ["Salesman", inv[3]],
      ["Cabang", inv[4]],
      ["Jenis Faktur", inv[5]],
      [inv[5] === "Layanan" ? "Sumber Order" : "Metode Pembayaran", inv[11]],
      [],
      ["Kode", "Nama", "Qty", "Harga", "Diskon %", "Nilai Diskon", "Total"],
      ...inv[16].map((l): Array<string | number> => [
        l[0],
        l[1],
        l[2],
        l[3],
        (l[4] * 100).toFixed(0),
        l[5],
        l[6],
      ]),
      [],
      ["Total Bruto", inv[18]],
      ["Diskon Barang", -inv[19]],
      ["Potongan Poin", -inv[20]],
      ["Potongan Voucher", -inv[21]],
      ["Subtotal", inv[22]],
      ["DPP", inv[14]],
      ["PPN", inv[15]],
      ["Total Tagihan", inv[13]],
      ["Poin Diperoleh", inv[25]],
      ["Status Pembayaran", inv[10]],
      ["Jatuh Tempo", tgl(inv[7])],
      ["No Faktur Pajak", inv[12] || "-"],
    ];
    downloadCsv(`faktur-${inv[0]}.csv`, rows);
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Faktur ${inv[0]}`}
      className="fixed inset-0 z-[85] grid place-items-center bg-slate-950/50 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="faktur-print max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print sticky top-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-5 py-3">
          <h2 className="font-heading font-bold text-[#12285C]">Faktur {inv[0]}</h2>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => window.print()}
              className="min-h-10 rounded-xl bg-[#12285C] px-4 text-xs font-bold text-white"
            >
              Cetak / Simpan PDF
            </button>
            <button
              onClick={exportCsv}
              className="min-h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-[#12285C]"
            >
              Unduh CSV
            </button>
            <button onClick={onClose} className="icon-button" aria-label="Tutup faktur">
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="p-6 text-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#12285C] pb-4">
            <div>
              <p className="font-heading text-xl font-extrabold text-[#12285C]">
                HARTINI ELECTRONIC
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Cabang {inv[4]}
                {cabang && (
                  <>
                    <br />
                    {cabang.address}
                    <br />
                    Telp. {cabang.phone}
                  </>
                )}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-[.12em] text-slate-500">
                No. Invoice
              </p>
              <p className="font-heading text-lg font-extrabold text-[#0F1B33]">{inv[0]}</p>
              <span className="mt-1 inline-block rounded-full bg-[#F4F6FA] px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                Faktur {inv[5]}
              </span>
            </div>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.1em] text-slate-500">
                Kepada
              </p>
              <p className="mt-1 font-heading text-base font-bold text-[#0F1B33]">
                {customerLabel(inv[2], inv[17])}
              </p>
              <p className="text-xs text-slate-500">{inv[1]}</p>
            </div>
            <div className="grid gap-1 text-xs sm:text-sm">
              {field("Tanggal", tgl(inv[6]))}
              {field("Tgl kirim", tgl(inv[8]))}
              {field("Via", inv[9])}
              {field("Salesman", inv[3])}
            </div>
          </div>
          <table className="mt-5 w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#F4F6FA] text-[11px] uppercase tracking-wide text-slate-500">
                <th className="border border-slate-200 p-2">Kode</th>
                <th className="border border-slate-200 p-2">Nama</th>
                <th className="border border-slate-200 p-2 text-right">Qty</th>
                <th className="border border-slate-200 p-2 text-right">Harga</th>
                <th className="border border-slate-200 p-2 text-right">Diskon</th>
                <th className="border border-slate-200 p-2 text-right">Nilai diskon</th>
                <th className="border border-slate-200 p-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {inv[16].map((l, i) => (
                <tr key={`${l[0]}-${i}`}>
                  <td className="border border-slate-200 p-2 font-semibold text-[#12285C]">
                    {l[0]}
                  </td>
                  <td className="border border-slate-200 p-2">{l[1]}</td>
                  <td className="border border-slate-200 p-2 text-right">{l[2]}</td>
                  <td className="border border-slate-200 p-2 text-right">{formatPrice(l[3])}</td>
                  <td className="border border-slate-200 p-2 text-right text-slate-500">
                    {l[4] ? `${(l[4] * 100).toFixed(0)}%` : "-"}
                  </td>
                  <td className="border border-slate-200 p-2 text-right text-red-600">
                    {l[5] ? `-${formatPrice(l[5])}` : "-"}
                  </td>
                  <td className="border border-slate-200 p-2 text-right font-semibold">
                    {formatPrice(l[6])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 flex flex-wrap justify-end gap-6">
            <div className="min-w-[280px] space-y-1 text-sm tabular-nums">
              {(
                [
                  ["Total bruto", inv[18], false],
                  ["Diskon barang", -inv[19], false],
                  ["Potongan poin", -inv[20], false],
                  ["Potongan voucher", -inv[21], false],
                  ["Subtotal setelah diskon", inv[22], true],
                  [
                    `DPP nilai lain (${Math.round((inv[24] || 11 / 12) * 12)}/12)`,
                    inv[22] - inv[15],
                    false,
                  ],
                  [`PPN ${Math.round((inv[23] || 0.12) * 100)}%`, inv[15], false],
                ] as Array<[string, number, boolean]>
              )
                .filter(([, v], i) => v !== 0 || i < 2 || i === 4)
                .map(([k, v, tebal]) => (
                  <div
                    key={k}
                    className={`flex justify-between gap-6 ${
                      v < 0
                        ? "text-red-600"
                        : tebal
                          ? "border-t border-slate-200 pt-1 font-bold text-[#12285C]"
                          : "text-slate-600"
                    }`}
                  >
                    <span>{k}</span>
                    <span>{v < 0 ? `-${formatPrice(-v)}` : formatPrice(v)}</span>
                  </div>
                ))}
              <div className="flex justify-between gap-6 border-t-2 border-slate-300 pt-1 font-heading text-base font-extrabold text-[#12285C]">
                <span>Total tagihan</span>
                <span>{formatPrice(inv[13])}</span>
              </div>
              {inv[25] > 0 && (
                <p className="pt-1 text-[11px] font-semibold text-emerald-700">
                  Poin diperoleh: {inv[25].toLocaleString("id-ID")} poin
                </p>
              )}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <div className="space-y-0.5">
              <p>
                {inv[5] === "Layanan" ? "Sumber order" : "Pembayaran"}:{" "}
                <b className="text-slate-700">{inv[11]}</b> · Status:{" "}
                <b className="text-slate-700">{inv[10]}</b>
              </p>
              <p>Jatuh tempo: {tgl(inv[7])}</p>
              <p>No. Faktur Pajak: {inv[12] || "-"}</p>
            </div>
            <div className="text-center">
              <p>Hormat kami,</p>
              <p className="mt-10 border-t border-slate-300 px-6 pt-1 font-semibold text-slate-700">
                {inv[3]}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminInvoices({ branch }: { branch?: string }) {
  const [all, setAll] = useState<InvoiceRow[] | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<InvoiceRow | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/invoices-2027.json`)
      .then((r) => r.json() as Promise<InvoiceRow[]>)
      .then(setAll)
      .catch(() => setAll([]));
  }, []);
  useEffect(() => setPage(0), [q]);
  const scoped = useMemo(
    () => (all ?? []).filter((r) => !branch || r[4] === branch),
    [all, branch],
  );
  const needle = q.trim().toLowerCase();
  const list = needle
    ? scoped.filter((r) => `${r[0]} ${r[1]} ${r[2]} ${r[3]}`.toLowerCase().includes(needle))
    : scoped;
  const PAGE = 25;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  if (!all) return <div className="skeleton h-64 rounded-2xl" />;
  return (
    <div className="space-y-5">
      <p className="text-xs leading-5 text-slate-500">
        Sumber: tabel t_invoice_header dan t_invoice_detail di database sistem 2027. Nomor invoice
        adalah kunci utama; setiap faktur memuat cabang, kasir, sales (dari m_pegawai), kanal
        pesanan, cara bayar, dan baris barang/jasa lengkap dengan HPP. Tanggal kirim diambil dari
        surat jalan. Tidak ada lagi faktur berstatus piutang: penjualan korporat dibayar di muka
        lewat transfer bank dan penjualan cicilan dibayar penuh oleh mitra pembiayaan. Klik satu
        baris untuk membuka faktur lengkap dan mengekspornya.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
          value={new Set(scoped.map((r) => r[3])).size.toLocaleString("id-ID")}
        />
        <Stat label="Nilai tagihan" value={formatPrice(scoped.reduce((t, r) => t + r[13], 0))} />
      </div>
      <input
        id="inv-q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="field"
        placeholder="Cari nomor invoice, ID pelanggan, nama pelanggan, atau nama sales"
        aria-label="Cari faktur"
      />
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-[#F4F6FA] text-xs text-slate-500">
            <tr>
              <th className="p-3">Nomor Invoice</th>
              <th className="p-3">Tanggal</th>
              <th className="p-3">ID Pelanggan</th>
              <th className="p-3">Nama Pelanggan</th>
              <th className="p-3">Nama Sales</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3 text-right">Faktur</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(page * PAGE, page * PAGE + PAGE).map((r) => (
              <tr
                key={r[0]}
                onClick={() => setOpen(r)}
                className="cursor-pointer border-t border-slate-100 tabular-nums hover:bg-slate-50"
              >
                <td className="p-3 font-bold text-[#12285C]">{r[0]}</td>
                <td className="whitespace-nowrap p-3 text-xs text-slate-500">{tgl(r[6])}</td>
                <td className="p-3 text-slate-600">{r[1]}</td>
                <td className="max-w-[230px] truncate p-3 text-slate-600">
                  {customerLabel(r[2], r[17])}
                </td>
                <td className="p-3 text-slate-600">{r[3]}</td>
                <td className="whitespace-nowrap p-3 text-right font-semibold">
                  {formatPrice(r[13])}
                </td>
                <td className="p-3 text-right">
                  <span className="text-xs font-bold text-[#FF7A1A]">Lihat / Export</span>
                </td>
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
      {open && <FakturView inv={open} onClose={() => setOpen(null)} />}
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
      <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-5 text-emerald-900">
        <b>Catatan:</b> delapan temuan di bawah adalah hasil pemeriksaan workbook lama. Database
        sistem 2027 (versi ternormalisasi) sudah memperbaiki sebagian besar di sumbernya: setiap
        transaksi kini punya tepat satu faktur, PPN memakai tarif 12% atas DPP nilai lain 11/12
        sehingga tidak ada lagi pencatatan ganda, dan tidak ada faktur berstatus piutang. Angka di
        bawah tetap ditampilkan sebagai jejak audit, bukan kondisi web saat ini.
      </p>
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
