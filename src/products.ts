// Status jual produk (aktif / nonaktif). Nilai bawaan ada di catalog.json; admin
// dapat menonaktifkan barang lewat dasbor, dan perubahannya disimpan di browser.
import { useSyncExternalStore } from "react";
import { products, type Product } from "./data";

const KEY = "hartini.productStatus";
function read(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}
let state: Record<string, boolean> = read();
const listeners = new Set<() => void>();

export function setProductActive(sku: string, active: boolean) {
  state = { ...state, [sku]: active };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* penyimpanan diblokir */
  }
  listeners.forEach((l) => l());
}

export const useProductStatus = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  );

export const isActive = (p: Product, override: Record<string, boolean>) =>
  override[p.id] ?? p.active;

/** Produk yang tampil di toko: hanya yang berstatus aktif. */
export function useActiveProducts(): Product[] {
  const override = useProductStatus();
  return products.filter((p) => isActive(p, override));
}
