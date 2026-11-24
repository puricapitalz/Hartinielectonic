// Stok yang bergerak. Titik awal = "Stok Akhir" sheet Stok Inventory (31 Des 2027).
// Pesanan web mengurangi stok; retur layak jual dan penerimaan barang supplier menambah stok.
// Status & rekomendasi order memakai rumus yang sama dengan sheet Stok Inventory.
import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { params, products } from "./data";
import { useLocalReturns, type ReturnEntry } from "./finance";
import type { Order } from "./orders";

/** Alasan retur yang barangnya kembali ke rak (layak jual). Barang rusak tidak. */
export const RESALEABLE_REASONS = [
  "Tidak sesuai pesanan",
  "Salah tipe / ukuran",
  "Pembeli berubah pikiran",
];
export const isResaleable = (r: ReturnEntry) =>
  r.source !== "excel" && RESALEABLE_REASONS.includes(r.reason);

/** Penerimaan barang dari supplier. Hanya Kepala Cabang yang mencatat. */
export type StockReceipt = {
  id: string;
  sku: string;
  qty: number;
  /** yyyy-mm-dd */
  date: string;
  supplier: string;
  /** nomor surat jalan / faktur supplier */
  docNo: string;
  note?: string;
  /** cabang yang menerima barang */
  branch: string;
  createdAt: string;
  voided?: boolean;
  voidedAt?: string;
};

const RECEIPTS_KEY = "hartini.receipts";
function readReceipts(): StockReceipt[] {
  try {
    return JSON.parse(localStorage.getItem(RECEIPTS_KEY) || "[]");
  } catch {
    return [];
  }
}
let receiptsState: StockReceipt[] = readReceipts();
const receiptListeners = new Set<() => void>();
function setReceipts(update: (c: StockReceipt[]) => StockReceipt[]) {
  receiptsState = update(receiptsState);
  try {
    localStorage.setItem(RECEIPTS_KEY, JSON.stringify(receiptsState));
  } catch {
    /* penyimpanan diblokir */
  }
  receiptListeners.forEach((l) => l());
}
export const useReceipts = () =>
  useSyncExternalStore(
    (l) => (receiptListeners.add(l), () => receiptListeners.delete(l)),
    () => receiptsState,
  );

export function addReceipt(r: Omit<StockReceipt, "id" | "createdAt">) {
  setReceipts((c) => [
    {
      ...r,
      id: `GRN-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
    },
    ...c,
  ]);
}
export const voidReceipt = (id: string) =>
  setReceipts((c) =>
    c.map((r) => (r.id === id ? { ...r, voided: true, voidedAt: new Date().toISOString() } : r)),
  );

export type StockStatus = "HABIS" | "KRITIS" | "MENIPIS" | "AMAN" | "OVERSTOCK";
export type LiveStock = {
  /** stok akhir di Excel */
  base: number;
  /** unit keluar karena pesanan web */
  out: number;
  /** unit kembali dari retur layak jual */
  back: number;
  /** unit masuk dari penerimaan barang supplier */
  received: number;
  stock: number;
  status: StockStatus;
  cover: number;
  reorder: number;
};

/** Rumus sheet Stok Inventory: kolom Stock Cukup, Status, Rekomendasi Order. */
export function evalStock(stock: number, min: number, soldPerYear: number) {
  const avg = soldPerYear / 12;
  const cover = avg === 0 ? 99 : Math.min(99, stock / avg);
  const status: StockStatus =
    stock <= 0
      ? "HABIS"
      : stock <= min
        ? "KRITIS"
        : cover < params.coverTarget
          ? "MENIPIS"
          : cover >= params.overstock
            ? "OVERSTOCK"
            : "AMAN";
  const reorder =
    status === "HABIS" || status === "KRITIS" || status === "MENIPIS"
      ? Math.max(0, Math.ceil(avg * (params.coverTarget + params.leadTime) - stock - 1e-9))
      : 0;
  return { cover, status, reorder };
}

export function computeStock(
  orders: Order[],
  returns: ReturnEntry[],
  receipts: StockReceipt[] = [],
) {
  const out: Record<string, number> = {};
  for (const o of orders)
    for (const i of o.items) out[i.productId] = (out[i.productId] || 0) + i.qty;
  const back: Record<string, number> = {};
  for (const r of returns) if (isResaleable(r)) back[r.sku] = (back[r.sku] || 0) + r.qty;
  const received: Record<string, number> = {};
  for (const r of receipts) if (!r.voided) received[r.sku] = (received[r.sku] || 0) + r.qty;
  const map: Record<string, LiveStock> = {};
  for (const p of products) {
    const stock = p.stock - (out[p.id] || 0) + (back[p.id] || 0) + (received[p.id] || 0);
    map[p.id] = {
      base: p.stock,
      out: out[p.id] || 0,
      back: back[p.id] || 0,
      received: received[p.id] || 0,
      stock,
      ...evalStock(stock, p.stockMin, p.sold),
    };
  }
  return map;
}

export function useStockMap(orders: Order[]) {
  const returns = useLocalReturns();
  const receipts = useReceipts();
  return useMemo(() => computeStock(orders, returns, receipts), [orders, returns, receipts]);
}

export const StockContext = createContext<Record<string, LiveStock>>(computeStock([], []));
export const useLiveStock = () => useContext(StockContext);
