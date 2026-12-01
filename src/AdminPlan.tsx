// Tab "Rencana vs Realisasi": membandingkan penjualan 2027 yang tercatat di
// database dengan Feasibility Study 5 tahun dan target cabang (t_target_cabang).
// Semua angka memakai dasar DPP (tanpa PPN), sama dengan laporan laba rugi.
import { useMemo } from "react";
import { MONTHS, dppOf, pnl, type Report, type SalesDb } from "./finance";
import { lineOfCategory, targetTable, type Plan } from "./plan";

const SHORT = MONTHS.map((m) => m.slice(0, 3));
const C = { actual: "#2a78d6", plan: "#eb6834", soft: "#cfe0f5" };

const miliar = (v: number) => (v / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 1 });
const rp = (v: number) =>
  `Rp ${Math.round(v).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;
const pct = (v: number, digits = 1) =>
  `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: digits })}%`;
const gap = (v: number) => `${v >= 0 ? "+" : "−"}${pct(Math.abs(v), 1)}`;

function Card({
  title,
  note,
  children,
  className = "",
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 ${className}`}
    >
      <h3 className="font-heading text-sm font-bold text-[#0F1B33]">{title}</h3>
      {note && <p className="mt-0.5 text-[11px] text-slate-500">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Kpi({
  label,
  value,
  foot,
  tone,
}: {
  label: string;
  value: string;
  foot: string;
  tone?: "good" | "bad";
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-heading text-xl font-extrabold tabular-nums text-[#0F1B33]">
        {value}
      </p>
      <p
        className={`mt-1 text-[11px] tabular-nums ${
          tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : "text-slate-500"
        }`}
      >
        {foot}
      </p>
    </div>
  );
}

/** Batang rencana (oranye) berdampingan dengan realisasi (biru). */
function Bars({
  labels,
  plan,
  actual,
  height = 190,
}: {
  labels: string[];
  plan: number[];
  actual: Array<number | null>;
  height?: number;
}) {
  const max = Math.max(...plan, ...actual.map((a) => a ?? 0)) * 1.12 || 1;
  const n = labels.length;
  const W = 760;
  const slot = W / n;
  const bw = Math.min(26, slot / 3.1);
  const y = (v: number) => height - (v / max) * height;
  return (
    <svg
      viewBox={`0 0 ${W} ${height + 34}`}
      className="w-full"
      role="img"
      aria-label="Penjualan rencana dibanding realisasi"
    >
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line
          key={f}
          x1="0"
          x2={W}
          y1={height - f * height}
          y2={height - f * height}
          stroke="#e8edf5"
        />
      ))}
      {labels.map((l, i) => {
        const cx = slot * (i + 0.5);
        const a = actual[i];
        return (
          <g key={l}>
            <rect
              x={cx - (a == null ? bw / 2 : bw + 2)}
              y={y(plan[i])}
              width={bw}
              height={height - y(plan[i])}
              rx="3"
              fill={C.plan}
            />
            {a != null && (
              <rect x={cx + 2} y={y(a)} width={bw} height={height - y(a)} rx="3" fill={C.actual} />
            )}
            <text x={cx} y={height + 14} textAnchor="middle" className="fill-slate-500 text-[10px]">
              {l}
            </text>
            <text
              x={cx}
              y={height + 28}
              textAnchor="middle"
              className="fill-slate-400 text-[9px] tabular-nums"
            >
              {miliar(plan[i])}
              {a != null ? ` / ${miliar(a)}` : ""}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const Legend = () => (
  <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-slate-500">
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm" style={{ background: C.plan }} /> Rencana FS
    </span>
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm" style={{ background: C.actual }} /> Realisasi database
    </span>
  </div>
);

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[520px] text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-left text-[10px] uppercase tracking-wide text-slate-500">
            {head.map((h, i) => (
              <th key={h} className={`pb-2 font-bold ${i ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-slate-50 tabular-nums">
              {r.map((c, j) => (
                <td key={j} className={`py-2 ${j ? "text-right" : "font-semibold text-[#0F1B33]"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminPlan({
  db,
  report,
  plan,
}: {
  db: SalesDb;
  report: Report;
  plan: Plan | null;
}) {
  const v = useMemo(() => {
    if (!plan) return null;
    const months = [...Array(12).keys()];
    const all = report.branches;
    const year = pnl(report, all, months);
    const monthly = months.map((m) => pnl(report, all, [m]).dpp);
    const targets = targetTable(plan);
    const targetYear = plan.targets.reduce((s, t) => s + t[2], 0);
    const planYear = plan.years[0];

    // realisasi per lini produk FS
    const lineOf = lineOfCategory(plan);
    const actualLine: Record<string, number> = {};
    for (const [cat, c] of Object.entries(report.categories)) {
      const name = lineOf[cat] ?? "Lainnya";
      actualLine[name] = (actualLine[name] || 0) + dppOf(c.omzet);
    }
    actualLine["Layanan Purna Jual"] = dppOf(db.services.reduce((s, x) => s + x.revenue, 0));

    const branchRows = all
      .map((b) => {
        const a = pnl(report, [b], months).dpp;
        const t = (targets[b] ?? []).reduce((s, x) => s + x, 0);
        return { b, a, t, ach: t ? a / t : 0 };
      })
      .sort((x, y2) => y2.ach - x.ach);

    return { year, monthly, planYear, targetYear, actualLine, branchRows };
  }, [plan, report, db]);

  if (!plan || !v) return <p className="text-sm text-slate-500">Memuat rencana 5 tahun…</p>;
  const { year, planYear } = v;
  const achPlan = year.dpp / planYear.revenue;
  const achTarget = year.dpp / v.targetYear;
  const inv = plan.investment;

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Penjualan 2027"
          value={`Rp ${miliar(year.dpp)} M`}
          foot={`${pct(achPlan)} dari rencana FS (Rp ${miliar(planYear.revenue)} M)`}
          tone={achPlan >= 0.98 ? "good" : "bad"}
        />
        <Kpi
          label="vs target cabang"
          value={pct(achTarget)}
          foot={`target resmi Rp ${miliar(v.targetYear)} M`}
          tone={achTarget >= 0.95 ? "good" : "bad"}
        />
        <Kpi
          label="Laba kotor"
          value={`Rp ${miliar(year.grossProfit)} M`}
          foot={`rencana Rp ${miliar(planYear.gross)} M · margin ${pct(year.grossMargin)}`}
          tone={year.grossProfit >= planYear.gross * 0.98 ? "good" : "bad"}
        />
        <Kpi
          label="Laba usaha cabang"
          value={`Rp ${miliar(year.operatingProfit)} M`}
          foot={`sebelum biaya pusat, penyusutan, bunga & pajak`}
        />
      </div>

      <Card
        title="Rencana 5 tahun vs realisasi"
        note="Penjualan tanpa PPN · miliar rupiah · 2028-2031 adalah proyeksi, belum ada transaksinya"
      >
        <Bars
          labels={plan.years.map((y2) => String(y2.year))}
          plan={plan.years.map((y2) => y2.revenue)}
          actual={plan.years.map((y2, i) => (i === 0 ? year.dpp : null))}
        />
        <Legend />
        <div className="mt-4">
          <Table
            head={["Tahun", "Penjualan", "HPP", "Laba kotor", "Margin kotor", "Laba bersih"]}
            rows={plan.years.map((y2) => [
              y2.year,
              `${miliar(y2.revenue)} M`,
              `${miliar(y2.cogs)} M`,
              `${miliar(y2.gross)} M`,
              pct(y2.gross / y2.revenue),
              `${miliar(y2.net)} M`,
            ])}
          />
        </div>
      </Card>

      <Card
        title="Bulanan 2027"
        note="Rencana bulanan FS (tab 3a) dibanding realisasi database · miliar rupiah"
      >
        <Bars labels={SHORT} plan={plan.monthly.revenue} actual={v.monthly} height={170} />
        <Legend />
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Per lini produk" note="Rencana FS tahun 1 vs realisasi 2027">
          <Table
            head={["Lini", "Rencana", "Realisasi", "Selisih"]}
            rows={plan.lines.map((l) => {
              const a = v.actualLine[l.name] ?? 0;
              const d = l.revenue[0] ? a / l.revenue[0] - 1 : 0;
              return [
                l.name,
                `${miliar(l.revenue[0])} M`,
                `${miliar(a)} M`,
                <span className={d >= -0.02 ? "text-emerald-600" : "text-red-600"}>{gap(d)}</span>,
              ];
            })}
          />
        </Card>

        <Card title="Target per cabang" note="target_penjualan_dpp 2027 vs realisasi">
          <Table
            head={["Cabang", "Target", "Realisasi", "Capaian"]}
            rows={v.branchRows.map((r) => [
              r.b,
              `${miliar(r.t)} M`,
              `${miliar(r.a)} M`,
              <span className={r.ach >= 0.95 ? "text-emerald-600" : "text-red-600"}>
                {pct(r.ach, 0)}
              </span>,
            ])}
          />
        </Card>
      </div>

      <Card
        title="Kelayakan investasi"
        note={`Imbal hasil yang diminta investor ${pct(inv.requiredReturn, 0)} · ${inv.verdict}`}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[
            ["Setoran awal", rp(inv.equity), "aset tetap + persediaan + kas"],
            ["NPV", `Rp ${miliar(inv.npv)} M`, "dengan nilai terminal"],
            ["IRR investor", pct(inv.irr), `batas ${pct(inv.requiredReturn, 0)}`],
            [
              "Kelipatan modal",
              `${inv.moic.toLocaleString("id-ID", { maximumFractionDigits: 2 })}x`,
              "MOIC 5 tahun",
            ],
            ["Payback", inv.payback, "tanpa nilai terminal"],
            [
              "Titik impas th-1",
              `Rp ${miliar(inv.breakeven)} M`,
              `margin of safety ${pct(inv.marginOfSafety, 0)}`,
            ],
            ["NPV tanpa terminal", `Rp ${miliar(inv.npvNoTerminal)} M`, "arus kas 5 tahun saja"],
            ["ROE tahun 5", pct(inv.roeY5), "laba bersih / ekuitas"],
          ].map(([label, value, foot]) => (
            <div key={label} className="rounded-xl bg-[#F4F6FA] p-3 dark:bg-slate-800">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                {label}
              </p>
              <p className="mt-1 font-heading text-sm font-extrabold tabular-nums text-[#0F1B33]">
                {value}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">{foot}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="Uji sensitivitas"
        note="Satu asumsi diubah, sisanya tetap. Dihitung di Feasibility Study tab 9."
      >
        <Table
          head={["Skenario", "Yang diubah", "IRR", "NPV", "Laba bersih th-5"]}
          rows={plan.scenarios.map((s) => [
            s.name,
            <span className="text-slate-500">{s.change}</span>,
            <span className={s.irr >= inv.requiredReturn ? "text-emerald-600" : "text-red-600"}>
              {pct(s.irr)}
            </span>,
            `${miliar(s.npv)} M`,
            `${miliar(s.netY5)} M`,
          ])}
        />
      </Card>

      <p className="text-[11px] leading-relaxed text-slate-500">
        Sumber: {plan.source}. Penjualan dan HPP realisasi diambil dari faktur 2027 di database
        sistem, bukan dari rencana, sehingga selisihnya nyata. Laba bersih rencana sudah
        memperhitungkan biaya kantor pusat, penyusutan, bunga, dan pajak yang belum ada di tabel
        biaya operasional cabang.
      </p>
    </div>
  );
}
