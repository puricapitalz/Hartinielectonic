// Rencana 5 tahun dari Feasibility Study + target cabang dari database sistem.
// Sumbernya public/data/plan.json, dibuat oleh scripts/build_plan.py.
// Semua angka rencana memakai dasar DPP (tanpa PPN), sama dengan laporan laba rugi.
import { useEffect, useState } from "react";

export type PlanYear = {
  year: number;
  revenue: number;
  cogs: number;
  gross: number;
  net: number;
};

export type PlanLine = {
  name: string;
  /** kategori katalog web yang masuk lini FS ini */
  categories: string[];
  /** penjualan rencana tahun 1-5 */
  revenue: number[];
  cogs: number[];
  unitsY1: number;
  priceY1: number;
  costY1: number;
};

export type Investment = {
  equity: number;
  npv: number;
  npvNoTerminal: number;
  irr: number;
  irrNoTerminal: number;
  payback: string;
  moic: number;
  roeY5: number;
  breakeven: number;
  marginOfSafety: number;
  verdict: string;
  requiredReturn: number;
};

export type Scenario = {
  name: string;
  change: string;
  irr: number;
  npv: number;
  netY5: number;
};

export type Plan = {
  source: string;
  years: PlanYear[];
  lines: PlanLine[];
  monthly: { revenue: number[]; cogs: number[]; units: number[] };
  investment: Investment;
  scenarios: Scenario[];
  /** [bulan 1-12, cabang, target penjualan DPP, target laba kontribusi] */
  targets: Array<[number, string, number, number]>;
};

let cache: Promise<Plan> | null = null;
export function loadPlan(): Promise<Plan> {
  cache ||= fetch(`${import.meta.env.BASE_URL}data/plan.json`).then((r) => {
    if (!r.ok) throw new Error("gagal memuat rencana");
    return r.json() as Promise<Plan>;
  });
  cache.catch(() => (cache = null));
  return cache;
}

export function usePlan() {
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    let off = false;
    loadPlan()
      .then((p) => !off && setPlan(p))
      .catch(() => !off && setPlan(null));
    return () => {
      off = true;
    };
  }, []);
  return plan;
}

/** target penjualan DPP per cabang per bulan: targets["Sidoarjo"][0] = Januari */
export function targetTable(plan: Plan) {
  const out: Record<string, number[]> = {};
  for (const [month, branch, sales] of plan.targets) {
    (out[branch] ||= Array(12).fill(0))[month - 1] += sales;
  }
  return out;
}

/** target laba kontribusi per cabang per bulan */
export function profitTargetTable(plan: Plan) {
  const out: Record<string, number[]> = {};
  for (const [month, branch, , profit] of plan.targets) {
    (out[branch] ||= Array(12).fill(0))[month - 1] += profit;
  }
  return out;
}

/** kategori katalog -> nama lini FS */
export function lineOfCategory(plan: Plan) {
  const out: Record<string, string> = {};
  for (const l of plan.lines) for (const c of l.categories) out[c] = l.name;
  return out;
}
