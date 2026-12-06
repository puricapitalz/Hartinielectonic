import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  AirVent,
  ArrowRight,
  BadgePercent,
  Banknote,
  BatteryCharging,
  Bolt,
  Box,
  BriefcaseBusiness,
  Camera,
  Check,
  ClipboardList,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CreditCard,
  Drill,
  Heart,
  Headphones,
  Gem,
  Gift,
  CheckCircle2,
  Laptop,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  Monitor,
  PackageCheck,
  Phone,
  Plus,
  Printer,
  Refrigerator,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Truck,
  Tv,
  UserRound,
  Moon,
  Sun,
  WashingMachine,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  branches,
  categories,
  formatPrice,
  nearestBranch,
  netPrice,
  params,
  pointsFor,
  products,
  PROMO,
  promoPct,
  provinces,
  quoteShipping,
  tariffs,
  type Tier,
  tierFor,
  type Product,
} from "./data";
import AdminExecutive from "./AdminExecutive";
import AdminPlan from "./AdminPlan";
import {
  ReportBarangMati,
  ReportBeliUlang,
  ReportEvaluasiKasir,
  ReportAging,
  ReportGudang,
  ReportKpiToko,
  ReportTutupKas,
} from "./AdminReports";
import { useOps } from "./ops";
import cashierCodes from "./generated/cashiers.json";
import { usePlan } from "./plan";
import { AdminCustomers, AdminInvoices, AdminProducts, AdminRecon, AdminStock } from "./AdminExtra";
import { RESALEABLE_REASONS, StockContext, useLiveStock, useStockMap } from "./stock";
import { isActive, useActiveProducts, useProductStatus } from "./products";
import { setDark, useDark } from "./theme";
import {
  GOOGLE_CLIENT_ID,
  findByEmail,
  findByPhone,
  linkGoogle,
  maskName,
  membershipOf,
  provinceOf,
  nextCustomerId,
  renderGoogleButton,
  saveAccount,
  signInAs,
  signOut,
  useCustomer,
  useExcelCustomers,
  type Customer,
  type GoogleProfile,
} from "./auth";
import { useRef } from "react";
import {
  MONTHS,
  buildReport,
  downloadCsv,
  dppOf,
  pnl,
  serialToDate,
  isCountedReturn,
  scopeDb,
  txMeta,
  useLedgerStore,
  useSalesDb,
  type Report,
  type SalesDb,
  type Tx,
  type TxStatus,
} from "./finance";
import {
  loadOrders,
  useReviews,
  newOrderId,
  nextStatus,
  saveOrders,
  type Order,
  type Review,
} from "./orders";

type Page =
  | "home"
  | "catalog"
  | "detail"
  | "installment"
  | "cart"
  | "checkout"
  | "branches"
  | "member"
  | "promo"
  | "about"
  | "career"
  | "contact"
  | "faq"
  | "orders"
  | "account"
  | "admin";

type CartItem = { product: Product; qty: number };

const categoryIcons = [
  Smartphone,
  Laptop,
  Tv,
  Headphones,
  Refrigerator,
  WashingMachine,
  AirVent,
  Sparkles,
  Bolt,
  Heart,
  Printer,
  Camera,
  BatteryCharging,
  Drill,
];

const navItems: Array<[string, Page]> = [
  ["Produk", "catalog"],
  ["Promo", "promo"],
  ["Cabang", "branches"],
  ["Member", "member"],
  ["Tentang", "about"],
  ["Kontak", "contact"],
];

/** Satu flyer landing page: periode Natal & Tahun Baru 1-31 Desember 2027. */
const promoFlyer = {
  title: "Diskon up to 25%, tanpa minimum belanja.",
  text: "Diskon 25% penuh untuk puluhan model perkakas, perawatan diri, dan peralatan rumah tangga; produk lain mengikuti potongan promonya masing-masing.",
  label: "Diskon s.d. 25%",
  image: `${import.meta.env.BASE_URL}promo-natal-2027.jpg`,
  alt: "Promo Natal dan Tahun Baru HARTINI, diskon hingga 25 persen tanpa minimum belanja, 1 sampai 31 Desember 2027",
};

function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <button
      onClick={() => go("home")}
      className={`logo-chip group flex items-center rounded-xl bg-white transition-transform hover:scale-[1.02] ${
        inverse ? "px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,.14)]" : "px-2 py-1"
      }`}
      aria-label="Ke beranda HARTINI ELECTRONIC"
    >
      <img
        src="/hartini-logo.png"
        alt="HARTINI ELECTRONIC"
        className={`${inverse ? "h-10 sm:h-11" : "h-8 sm:h-9"} w-auto object-contain`}
      />
    </button>
  );
}

let globalNavigate: ((page: Page, data?: string) => void) | null = null;
function go(page: Page, data?: string) {
  globalNavigate?.(page, data);
}

function Button({
  children,
  onClick,
  variant = "primary",
  className = "",
  type = "button",
  disabled = false,
  style,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  style?: CSSProperties;
}) {
  const styles = {
    primary: "bg-[#FF7A1A] text-white hover:bg-[#e9650c] shadow-[0_8px_22px_rgba(255,122,26,.2)]",
    secondary: "bg-[#12285C] text-white hover:bg-[#0d1e49]",
    outline: "border border-slate-200 bg-white text-[#12285C] hover:border-[#12285C]",
    ghost: "text-slate-600 hover:bg-slate-100",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={style}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

function Header({ cartCount }: { cartCount: number }) {
  const [mobile, setMobile] = useState(false);
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
        <div className="container flex h-[72px] items-center justify-between gap-5">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
            {navItems.map(([label, page]) => (
              <button
                key={page}
                onClick={() => go(page)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#12285C]"
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <ThemeButton />
            <AccountButton />
            <button onClick={() => go("orders")} className="icon-button" aria-label="Pesanan saya">
              <ClipboardList size={20} />
            </button>
            <button
              onClick={() => go("cart")}
              className="icon-button relative"
              aria-label={`Keranjang, ${cartCount} barang`}
            >
              <ShoppingCart size={20} />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-[#FF7A1A] text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setMobile(!mobile)}
              className="icon-button lg:hidden"
              aria-label="Buka menu"
            >
              {mobile ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
        {mobile && (
          <div className="border-t border-slate-100 bg-white px-5 py-4 shadow-xl lg:hidden">
            <nav className="grid gap-1">
              {navItems.map(([label, page]) => (
                <button
                  key={page}
                  onClick={() => {
                    go(page);
                    setMobile(false);
                  }}
                  className="flex min-h-12 items-center justify-between rounded-xl px-4 text-left font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {label}
                  <ChevronRight size={18} />
                </button>
              ))}
            </nav>
          </div>
        )}
      </header>
    </>
  );
}

function SectionTitle({
  eyebrow,
  title,
  text,
  action,
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex items-end justify-between gap-5">
      <div>
        {eyebrow && (
          <p className="mb-2 text-xs font-extrabold tracking-[.16em] text-[#FF7A1A]">{eyebrow}</p>
        )}
        <h2 className="font-heading text-2xl font-bold tracking-tight text-[#12285C] sm:text-3xl">
          {title}
        </h2>
        {text && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{text}</p>}
      </div>
      {action}
    </div>
  );
}

function ProductVisual({ product, className = "" }: { product: Product; className?: string }) {
  const index = categories.indexOf(product.category);
  const Icon = categoryIcons[index] || Box;
  const palettes = [
    "from-blue-50 to-blue-100 text-blue-700",
    "from-orange-50 to-amber-100 text-orange-600",
    "from-emerald-50 to-teal-100 text-emerald-700",
    "from-violet-50 to-indigo-100 text-violet-700",
  ];
  return (
    <div
      className={`relative grid place-items-center overflow-hidden bg-gradient-to-br ${palettes[index % palettes.length]} ${className}`}
      role="img"
      aria-label={`Ilustrasi ${product.name}`}
    >
      <div className="absolute -right-8 -top-10 size-28 rounded-full border-[18px] border-current opacity-[.05]" />
      <div className="absolute -bottom-9 -left-5 size-24 rounded-full bg-current opacity-[.05]" />
      <Icon
        className="relative drop-shadow-sm"
        size={className.includes("h-") ? 72 : 55}
        strokeWidth={1.35}
      />
      <span className="absolute bottom-3 rounded-full bg-white/75 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-500 backdrop-blur">
        {product.brand}
      </span>
    </div>
  );
}

function StockLabel({ product }: { product: Product }) {
  const stock = useLiveStock()[product.id]?.stock ?? product.stock;
  if (stock <= 0) return <span className="font-semibold text-red-600">Stok habis</span>;
  if (stock <= product.stockMin)
    return <span className="font-semibold text-orange-600">Sisa {stock}</span>;
  return <span className="font-semibold text-emerald-600">Stok tersedia</span>;
}

/** Produk yang boleh tampil di toko: hanya yang berstatus aktif. */
function useStorefront() {
  const live = useActiveProducts();
  return useMemo(
    () => ({
      all: live,
      /** urutan terlaris = unit terjual di sheet Analisis Produk */
      bestSellers: [...live].sort((a, b) => b.sold - a.sold),
      /** kandidat promo = stok berlebih (status OVERSTOCK di sheet Stok Inventory) */
      overstock: live
        .filter((p) => p.stockStatus === "OVERSTOCK")
        .sort((a, b) => b.cover - a.cover),
    }),
    [live],
  );
}

/** Harga jual. Saat promo, harga normal dicoret dan potongannya ditandai. */
function PriceTag({ product, big = false }: { product: Product; big?: boolean }) {
  const pct = promoPct(product);
  if (!pct)
    return (
      <p className={`font-heading font-extrabold text-[#12285C] ${big ? "text-3xl" : "text-base"}`}>
        {formatPrice(product.price)}
      </p>
    );
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p
          className={`font-heading font-extrabold text-[#C81E1E] ${big ? "text-3xl" : "text-base"}`}
        >
          {formatPrice(netPrice(product))}
        </p>
        <span className="rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] font-extrabold text-[#C81E1E]">
          -{Math.round(pct * 100)}%
        </span>
      </div>
      <p className={`mt-0.5 text-slate-400 ${big ? "text-sm" : "text-xs"}`}>
        Harga normal <s>{formatPrice(product.price)}</s>
      </p>
    </div>
  );
}

function ProductCard({
  product,
  addToCart,
  compare,
}: {
  product: Product;
  addToCart: (product: Product) => void;
  /** kontrol kotak "Bandingkan"; tidak dipakai di luar katalog */
  compare?: { checked: boolean; disabled: boolean; reason?: string; onToggle: () => void };
}) {
  const soldOut = (useLiveStock()[product.id]?.stock ?? product.stock) <= 0;
  return (
    <article className="product-card group">
      <div className="relative">
        <ProductVisual product={product} className="aspect-[4/3] w-full" />
        {product.abc === "A" && (
          <span className="absolute left-3 top-3 rounded-lg bg-[#FF7A1A] px-2.5 py-1 text-[11px] font-extrabold text-white">
            Terlaris
          </span>
        )}
        <button
          className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-white/90 text-slate-500 opacity-0 shadow-sm transition group-hover:opacity-100"
          aria-label="Simpan produk"
        >
          <Heart size={17} />
        </button>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="min-w-0 truncate font-bold uppercase tracking-wide text-slate-400">
            {product.brand} · {product.subcategory}
          </span>
          <StockLabel product={product} />
        </div>
        <button
          onClick={() => go("detail", product.id)}
          className="min-h-12 text-left font-heading text-sm font-semibold leading-5 text-[#12285C] transition hover:text-[#FF7A1A]"
        >
          {product.name}
        </button>
        <div className="mt-2 flex items-center gap-1 text-xs text-slate-500">
          {product.reviewCount > 0 ? (
            <>
              <Star size={13} className="fill-amber-400 text-amber-400" />{" "}
              {product.rating.toFixed(1)}
              <span className="text-slate-400">({product.reviewCount})</span>
            </>
          ) : (
            <span>Belum ada ulasan</span>
          )}
          <span className="text-slate-300">•</span> {product.sold.toLocaleString("id-ID")} terjual
        </div>
        <div className="mt-3">
          <PriceTag product={product} />
        </div>
        <div className="mt-3 inline-flex w-fit items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700">
          <CreditCard size={11} /> Cicilan 0%
        </div>
        <div className="mt-4 grid grid-cols-[1fr_44px] gap-2">
          <Button onClick={() => addToCart(product)} disabled={soldOut} className="px-2 text-xs">
            <ShoppingCart size={15} /> {soldOut ? "Habis" : "Tambah"}
          </Button>
          <a
            href={`https://wa.me/62315991276?text=${encodeURIComponent(`Halo HARTINI, saya tertarik dengan ${product.name}`)}`}
            target="_blank"
            rel="noreferrer"
            className="grid min-h-11 place-items-center rounded-xl border border-emerald-200 text-emerald-600 transition hover:bg-emerald-50"
            aria-label={`Tanya ${product.name} via WhatsApp`}
          >
            <MessageCircle size={18} />
          </a>
        </div>
        {compare && (
          <label
            title={compare.reason}
            className={`mt-3 flex items-center gap-2 text-[11px] font-semibold ${compare.disabled ? "cursor-not-allowed text-slate-300" : "cursor-pointer text-slate-600"}`}
          >
            <input
              type="checkbox"
              checked={compare.checked}
              disabled={compare.disabled}
              onChange={compare.onToggle}
              className="size-4 accent-[#FF7A1A]"
            />
            Bandingkan
          </label>
        )}
      </div>
    </article>
  );
}

/** Flyer promo landing page: satu gambar, klik untuk melihat produk diskon. */
function PromoBanner() {
  return (
    <div>
      <button
        onClick={() => go("promo")}
        className="group relative block aspect-[16/9] w-full overflow-hidden rounded-[22px] shadow-[0_24px_55px_rgba(18,40,92,.18)] sm:rounded-[28px]"
        aria-label={`${promoFlyer.label}. Lihat pilihan produk diskon`}
      >
        <img
          src={promoFlyer.image}
          alt={promoFlyer.alt}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
        />
        <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[#FF7A1A] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-lg sm:bottom-5 sm:right-5 sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm">
          Lihat Produk Diskon <ArrowRight size={15} />
        </span>
      </button>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-slate-500">
          <span className="font-extrabold text-[#FF7A1A]">{promoFlyer.label}</span> · {PROMO.period}{" "}
          · {PROMO.note}
        </p>
        <div className="flex gap-2">
          <Button onClick={() => go("promo")} className="min-h-10 px-4 text-xs">
            Produk Diskon <ArrowRight size={14} />
          </Button>
          <Button onClick={() => go("catalog")} variant="outline" className="min-h-10 px-4 text-xs">
            Semua Produk
          </Button>
        </div>
      </div>
    </div>
  );
}

function HomePage({ addToCart }: { addToCart: (product: Product) => void }) {
  const shop = useStorefront();
  const [search, setSearch] = useState("");
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    go("catalog", search);
  };
  return (
    <>
      <section className="bg-[#F4F6FA] pb-8 pt-5 sm:pt-8">
        <div className="container">
          <form onSubmit={submitSearch} className="relative z-10 mx-auto mb-5 max-w-4xl">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={22} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-14 w-full rounded-2xl border border-white bg-white pl-14 pr-28 text-sm shadow-[0_10px_35px_rgba(18,40,92,.1)] outline-none transition focus:ring-2 focus:ring-[#FF7A1A] sm:h-16"
              placeholder="Cari TV, kulkas, laptop, merek, atau kategori..."
              aria-label="Cari produk"
            />
            <Button
              type="submit"
              className="absolute right-1.5 top-1/2 min-h-11 -translate-y-1/2 px-5"
            >
              Cari
            </Button>
          </form>
          <PromoBanner />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionTitle
            eyebrow="JELAJAHI PRODUK"
            title="Semua kebutuhan, satu tempat"
            text="Dari elektronik personal hingga perlengkapan rumah tangga dan solusi energi."
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
            {categories.map((category, index) => {
              const Icon = categoryIcons[index];
              return (
                <button
                  key={category}
                  onClick={() => go("catalog", category)}
                  className="category-card group"
                >
                  <span className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-[#12285C] transition group-hover:bg-[#12285C] group-hover:text-white">
                    <Icon size={23} strokeWidth={1.7} />
                  </span>
                  <span className="mt-3 text-xs font-bold leading-4 text-slate-700">
                    {category}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section bg-[#F4F6FA]">
        <div className="container">
          <SectionTitle
            eyebrow="PILIHAN PELANGGAN"
            title="Produk Terlaris"
            action={
              <button
                onClick={() => go("catalog")}
                className="hidden items-center gap-1 text-sm font-bold text-[#12285C] sm:flex"
              >
                Lihat semua <ChevronRight size={17} />
              </button>
            }
          />
          <div className="product-grid">
            {shop.bestSellers.slice(0, 8).map((product) => (
              <ProductCard key={product.id} product={product} addToCart={addToCart} />
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionTitle
            eyebrow="HEMAT LEBIH BANYAK"
            title="Promo Minggu Ini"
            text="Pilihan promo terbatas yang diperbarui setiap minggu."
            action={
              <button
                onClick={() => go("promo")}
                className="hidden items-center gap-1 text-sm font-bold text-[#12285C] sm:flex"
              >
                Semua promo <ChevronRight size={17} />
              </button>
            }
          />
          <div className="product-grid">
            {shop.overstock.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} addToCart={addToCart} />
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionTitle
            eyebrow="CARA BAYAR FLEKSIBEL"
            title="Cicilan 0% & Metode Bayar"
            text="Transaksi aman dengan pilihan pembayaran yang sesuai kebutuhan Anda."
          />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {[
              [Banknote, "Tunai", "Di semua kasir"],
              [CreditCard, "Kartu Debit", "EDC bank partner"],
              [BadgePercent, "QRIS", "Cepat & praktis"],
              [Sparkles, "Cicilan 0%", "3, 6, 12 bulan"],
              [CreditCard, "Kartu Kredit", "Bank pilihan"],
              [Banknote, "Transfer Bank", "Konfirmasi otomatis"],
            ].map(([Icon, label, text]) => (
              <div key={label as string} className="rounded-2xl border border-slate-200 p-5">
                <Icon className="text-[#FF7A1A]" size={26} />
                <h3 className="mt-4 font-heading text-sm font-bold text-[#12285C]">
                  {label as string}
                </h3>
                <p className="mt-1 text-xs text-slate-500">{text as string}</p>
              </div>
            ))}
          </div>
          <button
            onClick={() => go("installment")}
            className="mt-5 flex w-full items-center justify-between rounded-2xl bg-blue-50 p-5 text-left text-[#12285C] transition hover:bg-blue-100"
          >
            <span>
              <strong className="block font-heading">Hitung cicilan produk impian Anda</strong>
              <span className="mt-1 block text-xs opacity-70">
                Coba simulator cicilan dalam hitungan detik
              </span>
            </span>
            <span className="grid size-10 place-items-center rounded-full bg-white">
              <ArrowRight size={18} />
            </span>
          </button>
        </div>
      </section>

      <section className="section pt-0">
        <div className="container">
          <div className="overflow-hidden rounded-[28px] bg-[#0C2952] text-white">
            <div className="grid lg:grid-cols-[.9fr_1.1fr]">
              <div className="relative overflow-hidden p-7 sm:p-10 lg:p-12">
                <div className="absolute -right-20 -top-20 size-64 rounded-full border-[50px] border-white/5" />
                <div className="relative">
                  <span className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-300">
                    <Bolt size={14} /> SOLUSI ENERGI
                  </span>
                  <h2 className="mt-5 font-heading text-3xl font-bold leading-tight sm:text-4xl">
                    Siaga saat listrik padam.
                  </h2>
                  <p className="mt-4 text-sm leading-6 text-white/65">
                    Solusi energi untuk rumah, usaha, dan wilayah dengan pasokan listrik terbatas.
                    Konsultasikan kebutuhan daya Anda bersama tim kami.
                  </p>
                  <Button
                    onClick={() => go("catalog", "Recording Media & Energy")}
                    className="mt-7"
                  >
                    Jelajahi Solusi Energi
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-3">
                {["Genset", "Power Station", "Solar Panel", "Inverter", "UPS", "Power Bank"].map(
                  (item, index) => (
                    <div
                      key={item}
                      className="grid min-h-32 place-items-center bg-[#102F5D] p-5 text-center"
                    >
                      {index % 2 ? (
                        <BatteryCharging className="mb-3 text-orange-400" />
                      ) : (
                        <Zap className="mb-3 text-orange-400" />
                      )}
                      <span className="font-heading text-sm font-bold">{item}</span>
                    </div>
                  ),
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section bg-[#F4F6FA]">
        <div className="container">
          <SectionTitle
            eyebrow="DEKAT DENGAN ANDA"
            title="Temukan cabang terdekat"
            text="20 cabang dengan layanan pengiriman, instalasi, dan purna jual."
            action={
              <Button onClick={() => go("branches")} variant="outline" className="hidden sm:flex">
                Lihat Semua Cabang
              </Button>
            }
          />
          <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
            <div className="map-pattern relative min-h-72 overflow-hidden rounded-[24px] bg-blue-100">
              <div className="absolute inset-0 bg-gradient-to-br from-[#D9E8F6]/80 to-[#EDF4FA]/70" />
              {[
                [22, 38],
                [35, 55],
                [55, 49],
                [66, 65],
                [76, 41],
                [83, 72],
              ].map(([left, top], i) => (
                <span
                  key={i}
                  style={{ left: `${left}%`, top: `${top}%` }}
                  className="absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#FF7A1A] text-white shadow-lg"
                >
                  <MapPin size={15} fill="currentColor" />
                </span>
              ))}
              <div className="absolute bottom-5 left-5 right-5 rounded-2xl bg-white/90 p-4 text-sm text-slate-600 shadow-lg backdrop-blur">
                <strong className="block font-heading text-[#12285C]">
                  Jaringan HARTINI ELECTRONIC
                </strong>{" "}
                Sumatera, Jawa, Bali, Kalimantan, Sulawesi, Nusa Tenggara, Maluku, dan Papua.
              </div>
            </div>
            <div className="grid gap-3">
              {branches.slice(0, 3).map((branch) => (
                <BranchMini key={branch.code} branch={branch} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionTitle eyebrow="CERITA PELANGGAN" title="Dipercaya keluarga Indonesia" />
          <div className="grid gap-4 md:grid-cols-3">
            {[
              [
                "Dewi Larasati",
                "Bandung",
                "Beli kulkas sekaligus dibantu pilih ukuran yang pas. Pengiriman cepat dan tim instalasinya rapi.",
              ],
              [
                "Andi Pratama",
                "Makassar",
                "Simulasi cicilan sangat jelas, tidak ada biaya yang membingungkan. Pelayanannya ramah.",
              ],
              [
                "Maria Tamelan",
                "Kupang",
                "Tim Hartini membantu hitung kebutuhan power station untuk rumah. Sekarang lebih tenang saat padam.",
              ],
            ].map(([name, city, quote]) => (
              <figure key={name} className="rounded-2xl border border-slate-200 p-6">
                <div className="flex gap-1 text-amber-400">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} size={15} fill="currentColor" />
                  ))}
                </div>
                <blockquote className="mt-4 text-sm leading-6 text-slate-600">“{quote}”</blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-blue-100 font-bold text-[#12285C]">
                    {name[0]}
                  </span>
                  <span>
                    <strong className="block text-sm text-[#12285C]">{name}</strong>
                    <span className="text-xs text-slate-400">{city}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
      <Newsletter />
    </>
  );
}

function BranchMini({ branch }: { branch: (typeof branches)[number] }) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#12285C]">
        <Store size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-heading text-sm font-bold text-[#12285C]">{branch.name}</h3>
        <p className="mt-1 truncate text-xs text-slate-500">{branch.address}</p>
        <p className="mt-2 text-[11px] font-bold text-emerald-600">Buka hari ini • 09.00–21.00</p>
      </div>
      <ChevronRight className="mt-2 text-slate-300" size={18} />
    </div>
  );
}

/** Satu baris perbandingan; tanda centang menandai nilai yang lebih unggul. */
function CompareRow({
  label,
  a,
  b,
  better,
}: {
  label: string;
  a: ReactNode;
  b: ReactNode;
  /** "a" | "b" bila salah satu lebih unggul, kosong bila setara/tak dinilai */
  better?: "a" | "b";
}) {
  const cell = (value: ReactNode, side: "a" | "b") => (
    <td
      className={`border-t border-slate-100 p-3 align-top text-sm ${better === side ? "font-bold text-[#12285C]" : "text-slate-600"}`}
    >
      <span className="flex items-start gap-1.5">
        {better === side && <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" />}
        <span className="min-w-0">{value}</span>
      </span>
    </td>
  );
  return (
    <tr>
      <th className="border-t border-slate-100 p-3 text-left align-top text-[11px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </th>
      {cell(a, "a")}
      {cell(b, "b")}
    </tr>
  );
}

function CompareDialog({
  items,
  onClose,
  addToCart,
}: {
  items: [Product, Product];
  onClose: () => void;
  addToCart: (product: Product) => void;
}) {
  const live = useLiveStock();
  const [a, b] = items;
  const pick = (x: number, y: number, bigger: boolean): "a" | "b" | undefined =>
    x === y ? undefined : (bigger ? x > y : x < y) ? "a" : "b";
  const stockA = live[a.id]?.stock ?? a.stock;
  const stockB = live[b.id]?.stock ?? b.stock;
  const rate = (p: Product) =>
    p.reviewCount ? `${p.rating.toFixed(1)} dari ${p.reviewCount} ulasan` : "Belum ada ulasan";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Perbandingan ${a.name} dan ${b.name}`}
      className="fixed inset-0 z-[85] grid place-items-center bg-slate-950/50 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#12285C]">Bandingkan Produk</h2>
            <p className="text-xs text-slate-500">Kategori {a.category}</p>
          </div>
          <button onClick={onClose} className="icon-button" aria-label="Tutup perbandingan">
            <X size={20} />
          </button>
        </div>
        <table className="w-full table-fixed">
          <thead>
            <tr>
              <th className="w-[86px] p-3 sm:w-[132px]" />
              {[a, b].map((p) => (
                <th key={p.id} className="p-3 text-left align-top">
                  <ProductVisual product={p} className="aspect-[4/3] w-full rounded-xl" />
                  <button
                    onClick={() => {
                      onClose();
                      go("detail", p.id);
                    }}
                    className="mt-2 block text-left font-heading text-sm font-bold leading-5 text-[#12285C] hover:text-[#FF7A1A]"
                  >
                    {p.name}
                  </button>
                  <span className="text-[11px] font-normal text-slate-400">{p.brand}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <CompareRow
              label="Harga"
              a={formatPrice(netPrice(a))}
              b={formatPrice(netPrice(b))}
              better={pick(netPrice(a), netPrice(b), false)}
            />
            <CompareRow
              label="Rating"
              a={rate(a)}
              b={rate(b)}
              better={pick(a.rating, b.rating, true)}
            />
            <CompareRow
              label="Terjual"
              a={`${a.sold.toLocaleString("id-ID")} unit`}
              b={`${b.sold.toLocaleString("id-ID")} unit`}
              better={pick(a.sold, b.sold, true)}
            />
            <CompareRow
              label="Stok"
              a={stockA > 0 ? `${stockA.toLocaleString("id-ID")} unit` : "Habis"}
              b={stockB > 0 ? `${stockB.toLocaleString("id-ID")} unit` : "Habis"}
              better={pick(stockA, stockB, true)}
            />
            <CompareRow
              label="Garansi"
              a={`${a.warranty} bulan`}
              b={`${b.warranty} bulan`}
              better={pick(a.warranty, b.warranty, true)}
            />
            <CompareRow
              label="Cicilan 12 bulan"
              a={`${formatPrice(Math.ceil(netPrice(a) / 12))}/bulan`}
              b={`${formatPrice(Math.ceil(netPrice(b) / 12))}/bulan`}
              better={pick(netPrice(a), netPrice(b), false)}
            />
            <CompareRow label="Sub-kategori" a={a.subcategory} b={b.subcategory} />
            <CompareRow label="Warna" a={a.color} b={b.color} />
            {[...new Set([...a.attrs, ...b.attrs].map(([label]) => label))].map((label) => {
              const va = a.attrs.find(([l]) => l === label)?.[1] ?? "-";
              const vb = b.attrs.find(([l]) => l === label)?.[1] ?? "-";
              return <CompareRow key={label} label={label} a={va} b={vb} />;
            })}
            <CompareRow label="Spesifikasi" a={a.spec} b={b.spec} />
            <CompareRow label="Supplier" a={a.supplier} b={b.supplier} />
            <tr>
              <th />
              {[a, b].map((p) => (
                <td key={p.id} className="border-t border-slate-100 p-3">
                  <Button
                    onClick={() => addToCart(p)}
                    disabled={(live[p.id]?.stock ?? p.stock) <= 0}
                    className="w-full px-2 text-xs"
                  >
                    <ShoppingCart size={15} />{" "}
                    {(live[p.id]?.stock ?? p.stock) <= 0 ? "Habis" : "Tambah"}
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <p className="px-5 pb-5 pt-1 text-[11px] text-slate-400">
          Tanda centang menandai nilai yang lebih unggul. Spesifikasi dan supplier tidak dinilai.
        </p>
      </div>
    </div>
  );
}

function CompareBar({
  items,
  category,
  onOpen,
  onRemove,
  onClear,
}: {
  items: Product[];
  category: string;
  onOpen: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-10px_30px_rgba(18,40,92,.12)] backdrop-blur sm:px-6">
      <div className="container flex flex-wrap items-center gap-3 px-0 pr-16 sm:pr-20">
        <span className="hidden text-xs font-bold uppercase tracking-wide text-slate-400 sm:inline">
          Bandingkan
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          {items.map((p) => (
            <span
              key={p.id}
              className="flex max-w-[200px] items-center gap-2 rounded-full bg-[#F4F6FA] py-1 pl-3 pr-1 text-xs font-semibold text-[#12285C]"
            >
              <span className="truncate">{p.name}</span>
              <button
                onClick={() => onRemove(p.id)}
                className="grid size-6 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                aria-label={`Hapus ${p.name} dari perbandingan`}
              >
                <X size={13} />
              </button>
            </span>
          ))}
          {items.length === 1 && (
            <span className="flex items-center text-xs text-slate-500">
              Pilih 1 produk lagi dari kategori {category}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="ghost" onClick={onClear} className="min-h-10 px-3 text-xs">
            Hapus semua
          </Button>
          <Button onClick={onOpen} disabled={items.length < 2} className="min-h-10 px-5 text-xs">
            Bandingkan ({items.length}/2)
          </Button>
        </div>
      </div>
    </div>
  );
}

function CatalogPage({
  initial,
  addToCart,
}: {
  initial: string;
  addToCart: (product: Product) => void;
}) {
  const initialCategory = categories.includes(initial) ? initial : "Semua";
  const [query, setQuery] = useState(categories.includes(initial) ? "" : initial);
  const [category, setCategory] = useState(initialCategory);
  const [brand, setBrand] = useState("Semua");
  const [sort, setSort] = useState("Terlaris");
  const [discountOnly, setDiscountOnly] = useState(false);
  const [promoOnly, setPromoOnly] = useState(false);
  const [inStock, setInStock] = useState(false);
  const [mobileFilter, setMobileFilter] = useState(false);
  // Bandingkan: maksimal 2 produk dan harus satu kategori.
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const compareItems = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => !!p);
  const compareCategory = compareItems[0]?.category ?? "";
  const toggleCompare = (p: Product) =>
    setCompareIds((ids) =>
      ids.includes(p.id) ? ids.filter((id) => id !== p.id) : [...ids, p.id].slice(0, 2),
    );
  const compareFor = (p: Product) => {
    const checked = compareIds.includes(p.id);
    const full = compareIds.length >= 2;
    const otherCategory = !!compareCategory && compareCategory !== p.category;
    return {
      checked,
      disabled: !checked && (full || otherCategory),
      reason: checked
        ? undefined
        : otherCategory
          ? `Hanya bisa membandingkan sesama kategori ${compareCategory}`
          : full
            ? "Maksimal 2 produk. Hapus salah satu dulu."
            : undefined,
      onToggle: () => toggleCompare(p),
    };
  };
  const shop = useStorefront();
  const brands = [...new Set(shop.all.map((p) => p.brand))].sort();
  const live = useLiveStock();
  const filtered = useMemo(() => {
    let result = shop.all.filter(
      (p) =>
        (!query ||
          `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(query.toLowerCase())) &&
        (category === "Semua" || p.category === category) &&
        (brand === "Semua" || p.brand === brand) &&
        (!discountOnly || p.rating >= 4) &&
        (!promoOnly || promoPct(p) > 0) &&
        (!inStock || live[p.id].stock > 0),
    );
    if (sort === "Termurah") result = [...result].sort((a, b) => netPrice(a) - netPrice(b));
    if (sort === "Termahal") result = [...result].sort((a, b) => netPrice(b) - netPrice(a));
    if (sort === "Rating tertinggi")
      result = [...result].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    if (sort === "Terlaris") result = [...result].sort((a, b) => b.sold - a.sold);
    return result;
  }, [query, category, brand, sort, discountOnly, promoOnly, inStock, live, shop]);
  const filters = (
    <div className="space-y-6">
      <FilterBlock label="Kategori">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="field">
          <option>Semua</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </FilterBlock>
      <FilterBlock label="Merek">
        <select value={brand} onChange={(e) => setBrand(e.target.value)} className="field">
          <option>Semua</option>
          {brands.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </FilterBlock>
      <FilterBlock label="Rentang Harga">
        <div className="grid grid-cols-2 gap-2">
          <input className="field px-3 text-xs" placeholder="Minimum" />
          <input className="field px-3 text-xs" placeholder="Maksimum" />
        </div>
      </FilterBlock>
      <label className="filter-check">
        <input
          type="checkbox"
          checked={promoOnly}
          onChange={(e) => setPromoOnly(e.target.checked)}
        />{" "}
        Sedang diskon
      </label>
      <label className="filter-check">
        <input
          type="checkbox"
          checked={discountOnly}
          onChange={(e) => setDiscountOnly(e.target.checked)}
        />{" "}
        Rating 4 ke atas
      </label>
      <label className="filter-check">
        <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />{" "}
        Stok tersedia
      </label>
    </div>
  );
  return (
    <main>
      <PageHero
        title="Katalog Produk"
        text="Temukan elektronik dan perlengkapan rumah yang tepat dari 14 kategori pilihan."
      />
      <div className="container section">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="field pl-11"
              placeholder="Cari nama produk atau merek..."
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setMobileFilter(true)}
              className="flex-1 lg:hidden"
            >
              <Wrench size={16} /> Filter
            </Button>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="field min-w-44"
            >
              <option>Terlaris</option>
              <option>Termurah</option>
              <option>Termahal</option>
              <option>Rating tertinggi</option>
            </select>
          </div>
        </div>
        <div className="grid gap-7 lg:grid-cols-[250px_1fr]">
          <aside className="hidden rounded-2xl border border-slate-200 p-5 lg:block">
            <h2 className="mb-6 font-heading text-lg font-bold text-[#12285C]">Filter Produk</h2>
            {filters}
          </aside>
          <div>
            <div className="mb-4 flex items-center justify-between text-sm">
              <p className="text-slate-500">
                <strong className="text-[#12285C]">{filtered.length}</strong> produk ditemukan
              </p>
              <button
                onClick={() => {
                  setQuery("");
                  setCategory("Semua");
                  setBrand("Semua");
                  setDiscountOnly(false);
                  setInStock(false);
                }}
                className="text-xs font-bold text-[#FF7A1A]"
              >
                Reset filter
              </button>
            </div>
            {filtered.length > 0 ? (
              <div className="product-grid">
                {filtered.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    addToCart={addToCart}
                    compare={compareFor(product)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState title="Produk tidak ditemukan" text="Coba kata kunci atau filter lain." />
            )}
          </div>
        </div>
      </div>
      {compareItems.length > 0 && (
        <CompareBar
          items={compareItems}
          category={compareCategory}
          onOpen={() => setCompareOpen(true)}
          onRemove={(id) => setCompareIds((ids) => ids.filter((x) => x !== id))}
          onClear={() => {
            setCompareIds([]);
            setCompareOpen(false);
          }}
        />
      )}
      {compareOpen && compareItems.length === 2 && (
        <CompareDialog
          items={[compareItems[0], compareItems[1]]}
          addToCart={addToCart}
          onClose={() => setCompareOpen(false)}
        />
      )}
      {mobileFilter && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/40 lg:hidden"
          onClick={() => setMobileFilter(false)}
        >
          <div
            className="absolute bottom-0 w-full rounded-t-[28px] bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-heading text-xl font-bold">Filter Produk</h2>
              <button onClick={() => setMobileFilter(false)}>
                <X />
              </button>
            </div>
            {filters}
            <Button onClick={() => setMobileFilter(false)} className="mt-7 w-full">
              Terapkan Filter
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}

function FilterBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="mb-2 block text-xs font-extrabold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      {children}
    </div>
  );
}

function ProductDetailPage({
  id,
  addToCart,
  reviews,
}: {
  id: string;
  addToCart: (product: Product, qty?: number) => void;
  reviews: Review[];
}) {
  const product = products.find((item) => item.id === id) || products[0];
  const status = useProductStatus();
  const aktif = isActive(product, status);
  const live = useLiveStock()[product.id];
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState("Spesifikasi");
  const related = products
    .filter(
      (item) =>
        item.category === product.category && item.id !== product.id && isActive(item, status),
    )
    .slice(0, 4);
  return (
    <main>
      <div className="container py-5 text-xs text-slate-500">
        <button onClick={() => go("home")}>Beranda</button>{" "}
        <ChevronRight className="inline" size={12} />{" "}
        <button onClick={() => go("catalog", product.category)}>{product.category}</button>{" "}
        <ChevronRight className="inline" size={12} />{" "}
        <span className="text-slate-700">{product.name}</span>
      </div>
      <section className="container pb-14 pt-2">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <ProductVisual
              product={product}
              className="h-[360px] w-full rounded-[28px] sm:h-[500px]"
            />
            <div className="mt-3 grid grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <button
                  key={i}
                  className={`overflow-hidden rounded-xl border-2 ${i === 1 ? "border-[#FF7A1A]" : "border-transparent"}`}
                >
                  <ProductVisual product={product} className="aspect-square w-full" />
                </button>
              ))}
            </div>
          </div>
          <div className="lg:pl-5">
            {!aktif && (
              <p
                role="status"
                className="mb-4 rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800"
              >
                Produk ini sedang tidak dijual. Hubungi cabang terdekat untuk ketersediaannya.
              </p>
            )}
            <span className="text-xs font-extrabold uppercase tracking-[.15em] text-[#FF7A1A]">
              {product.brand}
            </span>
            <h1 className="mt-3 font-heading text-3xl font-bold leading-tight text-[#12285C] sm:text-4xl">
              {product.name}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <span className="flex items-center gap-1">
                {product.reviewCount > 0 ? (
                  <>
                    <Star className="fill-amber-400 text-amber-400" size={16} />{" "}
                    {product.rating.toFixed(1)} ({product.reviewCount} ulasan)
                  </>
                ) : (
                  "Belum ada ulasan"
                )}
              </span>
              <span>•</span>
              <span>{product.sold.toLocaleString("id-ID")} terjual</span>
              <span>•</span>
              <span>SKU {product.id}</span>
            </div>
            <div className="mt-7 rounded-2xl bg-[#F4F6FA] p-5">
              <PriceTag product={product} big />
              <button
                onClick={() => go("installment", product.id)}
                className="mt-3 flex items-center gap-2 text-sm font-bold text-blue-700"
              >
                <CreditCard size={17} /> Cicilan 0% mulai{" "}
                {formatPrice(Math.ceil(netPrice(product) / 12))}
                /bulan <ChevronRight size={15} />
              </button>
            </div>
            <div className="mt-6 space-y-3">
              {[
                [ShieldCheck, `Garansi resmi ${product.warranty} bulan`],
                [
                  PackageCheck,
                  live.stock > 0
                    ? `Stok gudang ${live.stock.toLocaleString("id-ID")} unit`
                    : "Stok habis, sedang dipesan ke supplier",
                ],
                [
                  Truck,
                  `Ongkir dalam kota ${formatPrice(tariffs[0].fee)}, atau ambil gratis di toko`,
                ],
              ].map(([Icon, text]) => (
                <div
                  key={text as string}
                  className="flex items-center gap-3 text-sm text-slate-600"
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Icon size={17} />
                  </span>
                  {text as string}
                </div>
              ))}
            </div>
            <div className="mt-7 flex items-center gap-3">
              <div className="flex h-12 items-center rounded-xl border border-slate-200">
                <button
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="grid h-full w-10 place-items-center"
                >
                  <Minus size={16} />
                </button>
                <span className="w-8 text-center text-sm font-bold">{qty}</span>
                <button
                  onClick={() => setQty(qty + 1)}
                  className="grid h-full w-10 place-items-center"
                >
                  <Plus size={16} />
                </button>
              </div>
              <Button
                onClick={() => {
                  addToCart(product, qty);
                }}
                disabled={live.stock <= 0 || !aktif}
                className="flex-1"
              >
                <ShoppingCart size={18} />{" "}
                {!aktif ? "Tidak dijual" : live.stock <= 0 ? "Stok habis" : "Tambah ke Keranjang"}
              </Button>
            </div>
            <a
              href={`https://wa.me/62315991276?text=${encodeURIComponent(`Halo HARTINI, saya ingin konsultasi ${product.name}`)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 text-sm font-bold text-emerald-600 transition hover:bg-emerald-50"
            >
              <MessageCircle size={18} /> Tanya via WhatsApp
            </a>
          </div>
        </div>
      </section>
      <section className="border-y border-slate-200 bg-[#F8F9FB] py-12">
        <div className="container">
          <div className="flex gap-2 overflow-x-auto">
            {["Spesifikasi", "Pilihan Cicilan", "Ketersediaan"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`shrink-0 rounded-xl px-5 py-3 text-sm font-bold ${activeTab === tab ? "bg-[#12285C] text-white" : "bg-white text-slate-600"}`}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="mt-5 rounded-2xl bg-white p-6">
            {activeTab === "Spesifikasi" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Spec label="Spesifikasi utama" value={product.spec} />
                <Spec label="Merek" value={product.brand} />
                <Spec label="Kategori" value={product.category} />
                <Spec label="Sub-kategori" value={product.subcategory} />
                <Spec label="Warna" value={product.color} />
                {product.attrs.map(([label, value]) => (
                  <Spec key={label} label={label} value={value} />
                ))}
                <Spec label="Garansi" value={`${product.warranty} bulan`} />
                <Spec label="Supplier" value={product.supplier} />
              </div>
            )}
            {activeTab === "Pilihan Cicilan" && (
              <div className="grid gap-3 sm:grid-cols-3">
                {[3, 6, 12].map((tenor) => (
                  <div key={tenor} className="rounded-xl border border-slate-200 p-4">
                    <span className="text-xs text-slate-500">{tenor} bulan</span>
                    <strong className="mt-1 block text-[#12285C]">
                      {formatPrice(Math.ceil(netPrice(product) / tenor))}/bulan
                    </strong>
                    <span className="mt-2 block text-xs font-bold text-emerald-600">Bunga 0%</span>
                  </div>
                ))}
              </div>
            )}
            {activeTab === "Ketersediaan" && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Spec
                  label="Stok gudang saat ini"
                  value={`${live.stock.toLocaleString("id-ID")} unit`}
                />
                <Spec
                  label="Stok minimum"
                  value={`${product.stockMin.toLocaleString("id-ID")} unit`}
                />
                <Spec label="Status" value={live.status} />
                <p className="text-xs text-slate-500 sm:col-span-3">
                  Stok dikelola terpusat. Barang dikirim dari gudang ke cabang pilihan Anda, atau
                  langsung ke alamat Anda.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
      <ProductReviews reviews={reviews.filter((r) => r.productId === product.id && !r.hidden)} />
      {related.length > 0 && (
        <section className="section">
          <div className="container">
            <SectionTitle title="Produk Terkait" />
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} addToCart={addToCart} />
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-slate-100 pb-4">
      <span className="block text-xs text-slate-400">{label}</span>
      <strong className="mt-1 block text-sm text-slate-700">{value}</strong>
    </div>
  );
}

function InstallmentPage({ initialId }: { initialId: string }) {
  const shop = useStorefront();
  const initialProduct = products.find((p) => p.id === initialId) || products[0];
  const [productId, setProductId] = useState(initialProduct.id);
  const [price, setPrice] = useState(netPrice(initialProduct));
  const [tenor, setTenor] = useState(12);
  const [method, setMethod] = useState("Cicilan 0%");
  const fee = method === "Cicilan 0%" ? 0 : 0.015;
  const monthly = Math.ceil((price * (1 + fee * tenor)) / tenor);
  const selectProduct = (id: string) => {
    const selected = products.find((p) => p.id === id);
    if (selected) {
      setProductId(id);
      setPrice(netPrice(selected));
    }
  };
  return (
    <main>
      <PageHero
        title="Simulator Cicilan"
        text="Rencanakan belanja lebih nyaman dengan estimasi cicilan yang transparan."
      />
      <section className="section">
        <div className="container grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
          <div className="rounded-[24px] border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="font-heading text-xl font-bold text-[#12285C]">Atur simulasi</h2>
            <div className="mt-6 space-y-5">
              <FilterBlock label="Pilih Produk">
                <select
                  value={productId}
                  onChange={(e) => selectProduct(e.target.value)}
                  className="field"
                >
                  {shop.all.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </FilterBlock>
              <FilterBlock label="Harga Produk">
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="field"
                />
              </FilterBlock>
              <FilterBlock label="Tenor">
                <div className="grid grid-cols-4 gap-2">
                  {[3, 6, 12, 24].map((t) => (
                    <button
                      key={t}
                      onClick={() => setTenor(t)}
                      className={`rounded-xl border py-3 text-sm font-bold ${tenor === t ? "border-[#12285C] bg-[#12285C] text-white" : "border-slate-200"}`}
                    >
                      {t} bln
                    </button>
                  ))}
                </div>
              </FilterBlock>
              <FilterBlock label="Metode">
                <div className="grid gap-2 sm:grid-cols-2">
                  {["Cicilan 0%", "Kartu Kredit"].map((m) => (
                    <button
                      key={m}
                      onClick={() => setMethod(m)}
                      className={`flex items-center gap-3 rounded-xl border p-4 text-left text-sm font-bold ${method === m ? "border-[#FF7A1A] bg-orange-50 text-[#12285C]" : "border-slate-200"}`}
                    >
                      <span
                        className={`grid size-5 place-items-center rounded-full border ${method === m ? "border-[#FF7A1A] bg-[#FF7A1A] text-white" : "border-slate-300"}`}
                      >
                        {method === m && <Check size={12} />}
                      </span>
                      {m}
                    </button>
                  ))}
                </div>
              </FilterBlock>
            </div>
          </div>
          <div className="rounded-[24px] bg-[#12285C] p-7 text-white sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-white/55">
              Estimasi cicilan Anda
            </p>
            <p className="mt-5 font-heading text-4xl font-extrabold sm:text-5xl">
              {formatPrice(monthly)}
            </p>
            <p className="mt-2 text-sm text-white/60">per bulan selama {tenor} bulan</p>
            <div className="my-7 h-px bg-white/15" />
            <div className="space-y-3 text-sm">
              {[
                ["Harga produk", formatPrice(price)],
                ["Metode", method],
                ["Bunga", method === "Cicilan 0%" ? "0%" : "1,5% / bulan"],
                ["Total pembayaran", formatPrice(monthly * tenor)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <span className="text-white/55">{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <Button onClick={() => go("detail", productId)} className="mt-8 w-full">
              Lihat Produk <ArrowRight size={17} />
            </Button>
            <p className="mt-4 text-[11px] leading-5 text-white/45">
              Simulasi bersifat estimasi. Persetujuan cicilan mengikuti syarat dan ketentuan bank
              atau mitra pembiayaan.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function CartPage({
  cart,
  changeQty,
  remove,
}: {
  cart: CartItem[];
  changeQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
}) {
  const subtotal = cart.reduce((sum, item) => sum + netPrice(item.product) * item.qty, 0);
  const live = useLiveStock();
  return (
    <main>
      <PageHero
        title="Keranjang Belanja"
        text={`${cart.reduce((s, i) => s + i.qty, 0)} barang menunggu untuk dibawa pulang.`}
      />
      <section className="section">
        <div className="container">
          {cart.length === 0 ? (
            <EmptyState
              title="Keranjang masih kosong"
              text="Jelajahi katalog dan temukan produk yang Anda butuhkan."
              action={<Button onClick={() => go("catalog")}>Mulai Belanja</Button>}
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
              <div className="space-y-3">
                {cart.map(({ product, qty }) => (
                  <div
                    key={product.id}
                    className="flex gap-4 rounded-2xl border border-slate-200 p-4"
                  >
                    <ProductVisual
                      product={product}
                      className="size-24 shrink-0 rounded-xl sm:size-28"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-400">{product.brand}</p>
                      <button
                        onClick={() => go("detail", product.id)}
                        className="mt-1 text-left font-heading text-sm font-bold text-[#12285C]"
                      >
                        {product.name}
                      </button>
                      <div className="mt-2">
                        <PriceTag product={product} />
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center rounded-lg border border-slate-200">
                          <button
                            onClick={() => changeQty(product.id, Math.max(1, qty - 1))}
                            className="p-2"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="w-7 text-center text-xs font-bold">{qty}</span>
                          <button
                            onClick={() => changeQty(product.id, qty + 1)}
                            disabled={qty >= (live[product.id]?.stock ?? 0)}
                            className="p-2 disabled:opacity-30"
                            aria-label="Tambah jumlah"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <button
                          onClick={() => remove(product.id)}
                          className="text-xs font-bold text-red-500"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <OrderSummary subtotal={subtotal} onCheckout={() => go("checkout")} />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function OrderSummary({
  subtotal,
  shipping,
  onCheckout,
  buttonLabel = "Lanjut Checkout",
  buttonType = "button",
}: {
  subtotal: number;
  /** undefined = belum dipilih (halaman keranjang) */
  shipping?: number;
  onCheckout: () => void;
  buttonLabel?: string;
  buttonType?: "button" | "submit";
}) {
  return (
    <aside className="h-fit rounded-2xl border border-slate-200 p-6">
      <h2 className="font-heading text-lg font-bold text-[#12285C]">Ringkasan Pesanan</h2>
      <div className="mt-5 space-y-3 text-sm">
        <div className="flex justify-between text-slate-500">
          <span>Subtotal</span>
          <span>{formatPrice(subtotal)}</span>
        </div>
        <div className="flex justify-between text-slate-500">
          <span>Pengiriman</span>
          {shipping === undefined ? (
            <span className="text-xs">Dihitung saat checkout</span>
          ) : shipping === 0 ? (
            <span className="font-bold text-emerald-600">Gratis (ambil di toko)</span>
          ) : (
            <span>{formatPrice(shipping)}</span>
          )}
        </div>
        <div className="my-4 h-px bg-slate-200" />
        <div className="flex justify-between font-bold text-[#12285C]">
          <span>Total</span>
          <span className="font-heading text-xl">{formatPrice(subtotal + (shipping ?? 0))}</span>
        </div>
      </div>
      <Button
        type={buttonType}
        onClick={onCheckout}
        className="mt-6 w-full"
        disabled={subtotal === 0}
      >
        {buttonLabel} <ArrowRight size={17} />
      </Button>
      <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-slate-400">
        <ShieldCheck size={14} /> Transaksi aman & terlindungi
      </div>
    </aside>
  );
}

type CheckoutData = {
  customer: string;
  customerId: string;
  phone: string;
  address: string;
  branch: string;
  delivery: Order["delivery"];
  payment: string;
  shippingCode?: string;
  shippingFee: number;
  destCity?: string;
  destProvince?: string;
};

function LoginRequired({ title, text }: { title: string; text: string }) {
  return (
    <main>
      <PageHero title={title} text={text} />
      <div className="container section">
        <EmptyState
          title="Anda belum masuk"
          text="Masuk dengan akun Google, atau coba sebagai pelanggan contoh."
          action={<Button onClick={() => go("account")}>Masuk / Daftar</Button>}
        />
      </div>
    </main>
  );
}

function CheckoutPage({
  me,
  cart,
  placeOrder,
}: {
  me: Customer;
  cart: CartItem[];
  placeOrder: (data: CheckoutData) => void;
}) {
  const [customer, setCustomer] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [address, setAddress] = useState(me.address);
  const [destCity, setDestCity] = useState(me.city);
  const [destProvince, setDestProvince] = useState(provinceOf(me));
  // Cabang pengirim ditentukan sistem (terdekat dari alamat tujuan) dan tidak bisa
  // dipilih pembeli. Yang bisa dipilih hanya cabang tempat mengambil barang sendiri.
  const [pickupBranch, setPickupBranch] = useState(
    branches.some((b) => b.branch === me.branch) ? me.branch : "Jakarta",
  );
  const [delivery, setDelivery] = useState<Order["delivery"]>("Kirim ke alamat");
  const [payment, setPayment] = useState("Transfer Bank");
  const subtotal = cart.reduce((sum, item) => sum + netPrice(item.product) * item.qty, 0);
  const auto = nearestBranch(destCity, destProvince);
  const pickup = branches.find((b) => b.branch === pickupBranch) ?? auto;
  const ship = delivery === "Kirim ke alamat";
  const from = ship ? auto : pickup;
  const branch = from.branch;
  const quote = quoteShipping(auto, destCity || "-", destProvince);
  const tariff = quote.tariff;
  const shippingFee = delivery === "Kirim ke alamat" ? tariff.fee : 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    placeOrder({
      customer: customer.trim(),
      customerId: me.id,
      phone: phone.trim(),
      address: address.trim(),
      branch,
      delivery,
      payment,
      shippingCode: delivery === "Kirim ke alamat" ? tariff.code : undefined,
      shippingFee,
      destCity: delivery === "Kirim ke alamat" ? destCity.trim() : undefined,
      destProvince: delivery === "Kirim ke alamat" ? destProvince : undefined,
    });
  };
  if (!cart.length)
    return (
      <main>
        <PageHero title="Checkout" text="Selesaikan pesanan Anda." />
        <div className="container section">
          <EmptyState
            title="Tidak ada pesanan"
            text="Keranjang Anda sudah kosong."
            action={<Button onClick={() => go("catalog")}>Ke Katalog</Button>}
          />
        </div>
      </main>
    );
  return (
    <main>
      <PageHero title="Checkout" text="Pilih cara menerima barang dan metode pembayaran." />
      <form onSubmit={submit} className="container section grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <CheckoutBlock title="1. Data Pemesan">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                id="co-name"
                className="field"
                placeholder="Nama lengkap"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                required
                aria-label="Nama lengkap"
              />
              <input
                id="co-phone"
                className="field"
                placeholder="Nomor WhatsApp"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                aria-label="Nomor WhatsApp"
              />
              <textarea
                id="co-address"
                className="field min-h-24 sm:col-span-2"
                placeholder="Alamat lengkap"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required={delivery === "Kirim ke alamat"}
                aria-label="Alamat lengkap"
              />
              <p className="text-xs text-slate-500 sm:col-span-2">
                Akun {me.id} • diambil dari profil member Anda, boleh diubah untuk pesanan ini.
              </p>
            </div>
          </CheckoutBlock>
          <CheckoutBlock title="2. Cara Menerima Barang">
            <div className="grid gap-3 sm:grid-cols-2">
              {["Kirim ke alamat", "Ambil di toko"].map((item) => (
                <Choice
                  key={item}
                  active={delivery === item}
                  onClick={() => setDelivery(item as Order["delivery"])}
                  icon={item.startsWith("Kirim") ? <Truck /> : <Store />}
                  label={item}
                  text={
                    item.startsWith("Kirim")
                      ? `Dari cabang terdekat, mulai ${formatPrice(tariffs[0].fee)}`
                      : "Gratis, pilih dari 20 cabang"
                  }
                />
              ))}
            </div>
            {delivery === "Kirim ke alamat" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-extrabold uppercase tracking-wide text-slate-500">
                  Kota / kabupaten tujuan
                  <input
                    id="co-city"
                    value={destCity}
                    onChange={(e) => setDestCity(e.target.value)}
                    required
                    className="field mt-2 font-normal normal-case tracking-normal"
                    placeholder="mis. Sidoarjo"
                  />
                </label>
                <label className="block text-xs font-extrabold uppercase tracking-wide text-slate-500">
                  Provinsi tujuan
                  <select
                    id="co-province"
                    value={destProvince}
                    onChange={(e) => setDestProvince(e.target.value)}
                    className="field mt-2 font-normal normal-case tracking-normal"
                  >
                    {provinces.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {!ship && (
              <label className="mt-4 block text-xs font-extrabold uppercase tracking-wide text-slate-500">
                Cabang pengambilan
                <select
                  id="co-branch"
                  value={pickupBranch}
                  onChange={(e) => setPickupBranch(e.target.value)}
                  className="field mt-2 font-normal normal-case tracking-normal"
                >
                  {branches.map((b) => (
                    <option key={b.code} value={b.branch}>
                      {b.branch}, {b.province}
                    </option>
                  ))}
                </select>
                <span className="mt-2 block text-[11px] font-normal normal-case tracking-normal text-slate-500">
                  Barang disiapkan di cabang ini. Gratis, tanpa ongkir.
                </span>
              </label>
            )}
            {delivery === "Kirim ke alamat" && (
              <div
                role="status"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#12285C] bg-[#F4F6FA] p-4 text-sm"
              >
                <span className="min-w-0">
                  <strong className="block text-[#12285C]">
                    Dikirim dari Cabang {auto.branch} · {tariff.code} {tariff.name}
                  </strong>
                  <span className="text-xs text-slate-500">
                    {quote.reason}. {tariff.sla}.
                  </span>
                  <span className="mt-1 block text-[11px] text-slate-500">
                    Cabang pengirim ditentukan otomatis: HARTINI selalu mengirim dari cabang
                    terdekat dengan alamat tujuan.
                  </span>
                </span>
                <strong className="shrink-0 font-heading text-lg text-[#12285C]">
                  {formatPrice(tariff.fee)}
                </strong>
              </div>
            )}
          </CheckoutBlock>
          <CheckoutBlock title="3. Metode Pembayaran">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                "Transfer Bank",
                "QRIS",
                "Kartu Kredit",
                "Kartu Debit",
                "Cicilan 0%",
                ...(delivery === "Ambil di toko" ? ["Tunai"] : []),
              ].map((item) => (
                <Choice
                  key={item}
                  active={payment === item}
                  onClick={() => setPayment(item)}
                  icon={<CreditCard />}
                  label={item}
                  text={
                    item === "Cicilan 0%"
                      ? "Tenor 3, 6, atau 12 bulan"
                      : item === "Tunai"
                        ? "Bayar saat ambil di toko"
                        : "Pembayaran mock"
                  }
                />
              ))}
            </div>
          </CheckoutBlock>
        </div>
        <OrderSummary
          subtotal={subtotal}
          shipping={delivery === "Kirim ke alamat" ? shippingFee : 0}
          onCheckout={() => {}}
          buttonLabel="Buat Pesanan"
          buttonType="submit"
        />
      </form>
    </main>
  );
}

function CheckoutBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 p-6">
      <h2 className="mb-5 font-heading text-lg font-bold text-[#12285C]">{title}</h2>
      {children}
    </section>
  );
}
function Choice({
  active,
  onClick,
  icon,
  label,
  text,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
  text: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl border p-4 text-left ${active ? "border-[#FF7A1A] bg-orange-50" : "border-slate-200"}`}
    >
      <span className="text-[#FF7A1A]">{icon}</span>
      <span>
        <strong className="block text-sm text-[#12285C]">{label}</strong>
        <span className="text-xs text-slate-500">{text}</span>
      </span>
    </button>
  );
}

function BranchesPage() {
  const provinces = ["Semua", ...new Set(branches.map((b) => b.province))];
  const [province, setProvince] = useState("Semua");
  const shown = branches.filter((b) => province === "Semua" || b.province === province);
  return (
    <main>
      <PageHero
        title="Lokasi Cabang"
        text="Datang, konsultasi, dan coba produk langsung di cabang HARTINI terdekat."
      />
      <section className="section">
        <div className="container">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              <strong className="text-[#12285C]">{shown.length}</strong> cabang ditemukan
            </p>
            <select
              className="field max-w-xs"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
            >
              {provinces.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
            <div className="max-h-[660px] space-y-3 overflow-auto pr-1">
              {shown.map((branch) => (
                <article key={branch.code} className="rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-extrabold tracking-wider text-[#FF7A1A]">
                        {branch.code} • {branch.province}
                      </p>
                      <h2 className="mt-1 font-heading font-bold text-[#12285C]">{branch.name}</h2>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${branch.zone === "A-Stabil" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                    >
                      {branch.zone}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-5 text-slate-500">{branch.address}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded-lg bg-blue-50 px-2.5 py-1.5 font-semibold text-blue-700">
                      {branch.service}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">09.00–21.00</span>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(branch.address)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#12285C] text-xs font-bold text-white"
                    >
                      <MapPin size={15} /> Petunjuk Arah
                    </a>
                    <a
                      href={`tel:${branch.phone}`}
                      className="grid min-h-10 w-10 place-items-center rounded-lg border border-slate-200 text-[#12285C]"
                    >
                      <Phone size={16} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
            <div className="sticky top-28 hidden h-[660px] overflow-hidden rounded-[28px] border border-slate-200 bg-blue-50 lg:block">
              <iframe
                title="Peta jaringan cabang HARTINI ELECTRONIC di Indonesia"
                src={`https://www.google.com/maps?q=${encodeURIComponent(
                  province === "Semua" ? "Indonesia" : province,
                )}&output=embed`}
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="pointer-events-none absolute bottom-4 left-4 right-4 rounded-xl bg-white/90 p-4 text-xs text-slate-600 shadow-lg backdrop-blur">
                <strong className="block text-[#12285C]">Area pencarian: {province}</strong>
                Pilih cabang pada daftar untuk membuka petunjuk arah.
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

/** Lencana tingkat member: lingkaran berlapis dengan bintang di tengah. */
function TierMedal({ tone }: { tone: 0 | 1 | 2 | 3 }) {
  const ring = [
    ["#E8B27A", "#B06B2C", "#8A4E1B"],
    ["#E6EBF2", "#A9B4C4", "#7D8798"],
    ["#FBD66A", "#E3A712", "#B37D06"],
    ["#DCE6F5", "#9FB3D4", "#6F84A8"],
  ][tone];
  return (
    <span
      className="grid size-14 shrink-0 place-items-center rounded-full shadow-[0_6px_14px_rgba(15,27,51,.18)] sm:size-16"
      style={{
        background: `radial-gradient(circle at 32% 28%, ${ring[0]}, ${ring[1]} 62%, ${ring[2]})`,
      }}
      aria-hidden="true"
    >
      <span
        className="grid size-10 place-items-center rounded-full sm:size-11"
        style={{ background: `radial-gradient(circle at 34% 30%, ${ring[1]}, ${ring[2]})` }}
      >
        <Star size={20} className="fill-white/95 text-white/95" />
      </span>
    </span>
  );
}

/** Kado di kartu ajakan daftar. */
function GiftArt() {
  return (
    <svg
      viewBox="0 0 220 180"
      className="pointer-events-none absolute -bottom-4 -right-5 h-32 w-auto opacity-95 sm:h-40"
      role="img"
      aria-label="Kado member"
    >
      {[
        [16, 30, 7, "#F6B51E"],
        [200, 52, 5, "#F6B51E"],
        [30, 150, 6, "#1E3A8A"],
        [196, 140, 6, "#1E3A8A"],
        [48, 16, 5, "#F6B51E"],
      ].map(([cx, cy, r, f], i) => (
        <circle
          key={i}
          cx={cx as number}
          cy={cy as number}
          r={r as number}
          fill={f as string}
          opacity=".65"
        />
      ))}
      <rect x="44" y="74" width="132" height="86" rx="8" fill="#16306E" />
      <rect x="44" y="74" width="132" height="22" rx="6" fill="#1E3F8C" />
      <rect x="98" y="74" width="24" height="86" fill="#F6B51E" />
      <rect x="36" y="58" width="148" height="26" rx="8" fill="#1E3F8C" />
      <rect x="98" y="58" width="24" height="26" fill="#F6B51E" />
      <path d="M110 58c-18 0-30-8-30-19s16-13 22-5 8 24 8 24z" fill="#F6B51E" />
      <path d="M110 58c18 0 30-8 30-19s-16-13-22-5-8 24-8 24z" fill="#FFCE5A" />
      <circle cx="110" cy="40" r="7" fill="#F6B51E" />
    </svg>
  );
}

function MemberPage() {
  const me = useCustomer();
  const tiers = params.tiers;
  const manfaat = (t: Tier) =>
    [
      `1 poin setiap transaksi ${formatPrice(params.rpPerPoint)}`,
      t.promo && "Promo Eksklusif Member",
      t.voucher ? "Voucher Ulang Tahun" : null,
      t.prioritas && "Prioritas Layanan Pelanggan",
      t.manager && "Dedicated Account Manager",
      t.eksklusif &&
        (t.eksklusifLabel?.toLowerCase().includes("premium")
          ? "Penawaran Premium Eksklusif"
          : "Penawaran Produk Eksklusif"),
    ].filter(Boolean) as string[];
  const batas = (t: Tier) =>
    t.min === 0
      ? `< ${formatPrice(t.max ?? 0)}`
      : t.max
        ? `${formatPrice(t.min)} – < ${formatPrice(t.max)}`
        : `≥ ${formatPrice(t.min)}`;
  const banding: Array<[typeof Gift, string, (t: Tier) => boolean]> = [
    [Gift, "Voucher Ulang Tahun", (t) => !!t.voucher],
    [Star, "Promo Eksklusif Member", (t) => !!t.promo],
    [Headphones, "Prioritas Layanan Pelanggan", (t) => !!t.prioritas],
    [UserRound, "Dedicated Account Manager", (t) => !!t.manager],
    [Gem, "Penawaran Produk Eksklusif", (t) => !!t.eksklusif],
  ];
  return (
    <main className="bg-gradient-to-b from-[#EAF1FC] via-[#F4F8FD] to-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
      <section className="section">
        <div className="container">
          <header className="text-center">
            <h1 className="font-heading text-3xl font-extrabold text-[#12285C] sm:text-[40px]">
              Program Member HARTINI
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
              Nikmati berbagai keuntungan eksklusif dengan menjadi member HARTINI!
            </p>
            <span className="mx-auto mt-4 block h-1 w-28 rounded-full bg-[#F6B51E]" />
          </header>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {tiers.map((t, i) => {
              const premium = i === tiers.length - 1;
              return (
                <article
                  key={t.name}
                  className={`relative rounded-[22px] p-6 ${
                    premium
                      ? "bg-[#12285C] text-white shadow-[0_18px_40px_rgba(18,40,92,.28)] ring-2 ring-[#F6B51E]"
                      : "border border-slate-200 bg-white shadow-[0_10px_30px_rgba(18,40,92,.07)] dark:border-slate-700"
                  }`}
                >
                  {premium && (
                    <span className="absolute -top-3 right-4 flex items-center gap-1.5 rounded-lg bg-[#12285C] px-3 py-1.5 text-[11px] font-extrabold text-[#F6B51E] ring-2 ring-[#F6B51E]">
                      <Star size={12} className="fill-[#F6B51E]" /> Member Premium
                    </span>
                  )}
                  <div className="flex items-center gap-4">
                    <TierMedal tone={i as 0 | 1 | 2 | 3} />
                    <div className="min-w-0">
                      <h2
                        className={`font-heading text-2xl font-extrabold ${premium ? "text-white" : "text-[#12285C]"}`}
                      >
                        {t.name}
                      </h2>
                      <p
                        className={`mt-0.5 text-[11px] ${premium ? "text-white/60" : "text-slate-500"}`}
                      >
                        Total Belanja Kumulatif
                      </p>
                      <p
                        className={`mt-1 text-sm font-extrabold ${premium ? "text-white" : "text-[#12285C]"}`}
                      >
                        {batas(t)}
                      </p>
                    </div>
                  </div>
                  <hr className={`my-5 ${premium ? "border-white/15" : "border-slate-200"}`} />
                  <ul className="space-y-3">
                    {manfaat(t).map((m) => (
                      <li key={m} className="flex gap-2.5 text-sm">
                        <CheckCircle2
                          size={17}
                          className={`mt-0.5 shrink-0 ${premium ? "text-[#F6B51E]" : "text-[#2a78d6]"}`}
                        />
                        <span className={premium ? "text-white/90" : "text-slate-700"}>{m}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
            <div className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-[0_10px_30px_rgba(18,40,92,.07)] dark:border-slate-700">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-[#12285C] text-white">
                    <tr>
                      <th className="px-5 py-3.5 font-bold">Manfaat</th>
                      {tiers.map((t) => (
                        <th key={t.name} className="px-5 py-3.5 text-center font-bold">
                          {t.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {banding.map(([Icon, label, punya]) => (
                      <tr key={label} className="border-b border-slate-100 last:border-0">
                        <td className="px-5 py-3">
                          <span className="flex items-center gap-2.5 font-semibold text-slate-700">
                            <Icon size={17} className="shrink-0 text-[#2a78d6]" />
                            {label}
                          </span>
                        </td>
                        {tiers.map((t) => (
                          <td key={t.name} className="px-5 py-3 text-center">
                            {punya(t) ? (
                              <CheckCircle2
                                size={19}
                                className="mx-auto fill-emerald-500 text-white"
                                aria-label="tersedia"
                              />
                            ) : (
                              <span className="text-slate-300" aria-label="tidak tersedia">
                                —
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-[20px] bg-[#EAF1FC] p-6 dark:bg-slate-800 sm:p-7">
              <GiftArt />
              <div className="relative">
                <h2 className="max-w-[78%] font-heading text-lg font-extrabold leading-6 text-[#12285C] sm:text-xl sm:leading-7">
                  {me
                    ? `Halo, ${me.name.split(" ")[0]}!`
                    : "Daftar Sekarang Menjadi Member HARTINI!"}
                </h2>
                <p className="mt-3 max-w-[62%] text-[13px] leading-6 text-slate-600">
                  {me
                    ? "Lihat tingkat member, total belanja, dan poin Anda di halaman akun."
                    : "Dapatkan berbagai keuntungan menarik dan nikmati pengalaman belanja yang lebih istimewa."}
                </p>
                <Button
                  onClick={() => go("account")}
                  className="mt-6"
                  style={{ background: "#F6B51E", color: "#12285C" }}
                >
                  {me ? "Buka Akun Saya" : "Daftar Member Gratis"} <ArrowRight size={16} />
                </Button>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] leading-5 text-slate-500">
            Tingkat naik otomatis begitu total belanja kumulatif melewati ambangnya, dan setiap
            perpindahan tingkat tercatat tanggalnya. Poin ditukar minimal{" "}
            {(params.minRedeem ?? 5000).toLocaleString("id-ID")} poin, maksimal{" "}
            {Math.round((params.maxRedeemPct ?? 0.1) * 100)}% dari nilai nota, dengan nilai tukar Rp
            {params.pointValue ?? 10} per poin.
          </p>
        </div>
      </section>
    </main>
  );
}

function PromoPage({ addToCart }: { addToCart: (product: Product) => void }) {
  const shop = useStorefront();
  const [seconds, setSeconds] = useState(3 * 24 * 60 * 60 + 8 * 60 * 60 + 42 * 60);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  const time = [
    Math.floor(seconds / 86400),
    Math.floor((seconds % 86400) / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ];
  // produk yang benar-benar didiskon, potongan terbesar lebih dulu
  const promoProducts = useMemo(
    () =>
      shop.all
        .filter((p) => promoPct(p) > 0)
        .sort((a, b) => promoPct(b) - promoPct(a) || b.sold - a.sold),
    [shop],
  );
  return (
    <main>
      <PageHero
        title="Promo & Katalog Bulanan"
        text="Penawaran terpilih untuk kebutuhan elektronik keluarga Anda."
      />
      <section className="section">
        <div className="container">
          <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
            <button
              onClick={() =>
                document.getElementById("produk-promo")?.scrollIntoView({ behavior: "smooth" })
              }
              className="group relative block aspect-[16/9] w-full overflow-hidden rounded-[24px] shadow-[0_20px_45px_rgba(18,40,92,.16)]"
              aria-label="Lihat pilihan produk diskon"
            >
              <img
                src={promoFlyer.image}
                alt={promoFlyer.alt}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
            </button>
            <div className="rounded-[24px] bg-gradient-to-br from-[#12285C] to-[#2456A4] p-7 text-white sm:p-8">
              <span className="rounded-full bg-[#FF7A1A] px-3 py-1.5 text-xs font-bold">
                PROMO TERBATAS
              </span>
              <h2 className="mt-5 font-heading text-2xl font-bold">{PROMO.title}</h2>
              <p className="mt-3 text-sm leading-6 text-white/70">
                {PROMO.period}, {PROMO.note.toLowerCase()}. Potongan penuh{" "}
                {Math.round(PROMO.max * 100)}% berlaku untuk {PROMO.fullCount} model yang marginnya
                sanggup menanggungnya; produk lain memakai potongan promo masing-masing 3-15%,
                langsung dari tabel promo di database.
              </p>
              <p className="mb-3 mt-6 text-xs font-bold text-white/50">Berakhir dalam</p>
              <div className="flex gap-2">
                {time.map((v, i) => (
                  <div
                    key={i}
                    className="min-w-14 rounded-xl bg-white/10 p-3 text-center backdrop-blur"
                  >
                    <strong className="block font-heading text-xl">
                      {String(v).padStart(2, "0")}
                    </strong>
                    <span className="text-[9px] text-white/50">
                      {["HARI", "JAM", "MENIT", "DETIK"][i]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div id="produk-promo" className="scroll-mt-24">
            <SectionTitle
              eyebrow="PILIHAN PRODUK DISKON"
              title={`${promoProducts.length} produk sedang diskon`}
              text={`Diurutkan dari potongan terbesar, jadi ${PROMO.fullCount} produk berdiskon ${Math.round(PROMO.max * 100)}% tampil paling atas. Harga normal dicoret agar jelas berapa hematnya.`}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {promoProducts.map((product) => (
              <ProductCard key={product.id} product={product} addToCart={addToCart} />
            ))}
          </div>
          <div className="mt-8 text-center">
            <Button onClick={() => go("catalog")} variant="outline">
              Lihat Semua Produk <ArrowRight size={16} />
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}

function AboutPage() {
  return (
    <main>
      <PageHero
        title="Tentang HARTINI"
        text="Usaha keluarga sejak 1998, cabang modern pertama dibuka di Jakarta pada 2012."
      />
      <section className="section">
        <div className="container">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <p className="eyebrow">CERITA KAMI</p>
              <h2 className="mt-3 font-heading text-3xl font-bold text-[#12285C]">
                Elektronik berkualitas harus mudah dijangkau siapa saja.
              </h2>
              <p className="mt-5 text-sm leading-7 text-slate-600">
                HARTINI ELECTRONIC bermula pada 1998 dari sebuah toko keluarga dengan keyakinan
                sederhana: pelanggan berhak mendapat penjelasan yang jujur, pilihan yang lengkap,
                dan layanan yang tetap hadir setelah transaksi selesai.
              </p>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Pada 16 Maret 2012 toko pertama itu pindah dan berganti format menjadi cabang modern
                di Jakarta Selatan. Cabang Jakarta inilah yang tercatat sebagai cabang tertua dalam
                data perusahaan, disusul Surabaya (2013) dan Bandung (2014).
              </p>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Kini kami melayani pelanggan melalui 20 cabang di 15 provinsi, didukung 440 karyawan
                dan jaringan layanan purna jual yang terus berkembang.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                ["20", "Cabang"],
                ["15", "Provinsi"],
                ["440", "Karyawan"],
                ["173+", "Pilihan SKU"],
              ].map(([num, label]) => (
                <div key={label} className="rounded-2xl bg-[#F4F6FA] p-6">
                  <strong className="font-heading text-4xl text-[#FF7A1A]">{num}</strong>
                  <span className="mt-2 block text-sm font-semibold text-slate-500">{label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-14 grid gap-4 md:grid-cols-3">
            {[
              [
                Heart,
                "Ramah Keluarga",
                "Kami mendengarkan dan menjelaskan tanpa bahasa yang rumit.",
              ],
              [
                ShieldCheck,
                "Dapat Dipercaya",
                "Harga transparan, garansi resmi, dan dukungan purna jual.",
              ],
              [
                MapPin,
                "Dekat & Relevan",
                "Pilihan produk disesuaikan dengan kebutuhan setiap daerah.",
              ],
            ].map(([Icon, title, text]) => (
              <div key={title as string} className="rounded-2xl border border-slate-200 p-6">
                <Icon className="text-[#FF7A1A]" />
                <h3 className="mt-4 font-heading font-bold text-[#12285C]">{title as string}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">{text as string}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

function CareerPage({ notify }: { notify: (m: string) => void }) {
  const jobs = [
    ["Kasir", "Jakarta, Bandung, Makassar", "Penuh waktu"],
    ["Sales Consultant", "Surabaya, Medan, Denpasar", "Penuh waktu"],
    ["Admin Gudang", "Kupang, Pontianak", "Penuh waktu"],
  ];
  return (
    <main>
      <PageHero
        title="Karir di HARTINI"
        text="Tumbuh bersama tim yang ramah, tangguh, dan dekat dengan pelanggan."
      />
      <section className="section">
        <div className="container max-w-4xl">
          <SectionTitle
            title="Posisi yang tersedia"
            text="Kami mencari talenta yang senang membantu dan mau terus belajar."
          />
          <div className="space-y-3">
            {jobs.map(([role, location, type]) => (
              <article
                key={role}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200 p-5 sm:flex-row sm:items-center"
              >
                <span className="grid size-12 place-items-center rounded-xl bg-blue-50 text-[#12285C]">
                  <BriefcaseBusiness />
                </span>
                <div className="flex-1">
                  <h2 className="font-heading font-bold text-[#12285C]">{role}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {location} • {type}
                  </p>
                </div>
                <Button
                  onClick={() => notify(`Formulir lamaran ${role} dibuka.`)}
                  variant="outline"
                >
                  Lamar Posisi
                </Button>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

function ContactPage({ notify }: { notify: (m: string) => void }) {
  return (
    <main>
      <PageHero
        title="Hubungi Kami"
        text="Tim HARTINI siap membantu kebutuhan produk, pesanan, dan layanan Anda."
      />
      <section className="section">
        <div className="container grid gap-6 lg:grid-cols-[.75fr_1.25fr]">
          <div className="space-y-3">
            {[
              [MessageCircle, "WhatsApp", "031 5991276"],
              [Phone, "Layanan Pelanggan", "031 5991276"],
              [Store, "Email", "halo@hartini.example"],
            ].map(([Icon, label, value]) => (
              <div
                key={label as string}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 p-5"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-[#12285C]">
                  <Icon />
                </span>
                <div>
                  <p className="text-xs text-slate-400">{label as string}</p>
                  <strong className="text-sm text-[#12285C]">{value as string}</strong>
                </div>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              notify("Pesan Anda berhasil dikirim.");
            }}
            className="rounded-[24px] bg-[#F4F6FA] p-6 sm:p-8"
          >
            <h2 className="font-heading text-xl font-bold text-[#12285C]">Kirim Pesan</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <input className="field" placeholder="Nama lengkap" required />
              <input className="field" type="email" placeholder="Email" required />
              <select className="field sm:col-span-2">
                <option>Topik: Informasi produk</option>
                <option>Status pesanan</option>
                <option>Garansi & servis</option>
                <option>Kerja sama</option>
              </select>
              <textarea
                className="field min-h-32 sm:col-span-2"
                placeholder="Ceritakan yang dapat kami bantu..."
                required
              />
              <Button type="submit" className="sm:col-span-2 sm:w-fit">
                Kirim Pesan
              </Button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}

function FaqPage() {
  const faqs = [
    [
      "Apakah semua produk bergaransi resmi?",
      "Ya. Setiap produk dilengkapi garansi resmi sesuai ketentuan merek, minimal 12 bulan. Lama garansi tiap produk tertera di halaman detail.",
    ],
    [
      "Bagaimana kebijakan retur?",
      "Pengajuan retur dapat dilakukan maksimal 7 hari setelah barang diterima untuk produk yang tidak sesuai pesanan atau cacat saat diterima.",
    ],
    [
      "Bagaimana cara mengajukan cicilan 0%?",
      "Pilih metode Cicilan 0% saat checkout. Tenor 3, 6, atau 12 bulan melalui bank mitra, multifinance, atau kredit internal toko.",
    ],
    [
      "Berapa lama waktu pengiriman?",
      "Dalam kota maksimal 2 hari kerja (Rp75.000), luar kota/antar kabupaten maksimal 4 hari kerja (Rp250.000), dan antar pulau 5–10 hari kerja (Rp650.000). Ambil di toko gratis.",
    ],
    [
      "Apakah ada layanan instalasi?",
      "Tersedia instalasi AC, TV, mesin cuci, kulkas, komputer, CCTV, solar panel, dan produk pilihan lainnya.",
    ],
  ];
  const [open, setOpen] = useState(0);
  return (
    <main>
      <PageHero
        title="Pertanyaan Umum"
        text="Jawaban cepat seputar belanja, garansi, cicilan, dan pengiriman."
      />
      <section className="section">
        <div className="container max-w-3xl space-y-3">
          {faqs.map(([q, a], i) => (
            <article key={q} className="overflow-hidden rounded-2xl border border-slate-200">
              <button
                onClick={() => setOpen(open === i ? -1 : i)}
                className="flex min-h-16 w-full items-center justify-between gap-4 px-5 text-left font-heading text-sm font-bold text-[#12285C]"
              >
                {q}
                <ChevronDown
                  className={`shrink-0 transition ${open === i ? "rotate-180" : ""}`}
                  size={18}
                />
              </button>
              {open === i && (
                <p className="border-t border-slate-100 px-5 py-4 text-sm leading-6 text-slate-500">
                  {a}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

function PageHero({ title, text }: { title: string; text: string }) {
  return (
    <section className="relative overflow-hidden bg-[#12285C] py-12 text-white sm:py-16">
      <div className="absolute -right-20 -top-32 size-96 rounded-full border-[70px] border-white/[.04]" />
      <div className="container relative">
        <p className="mb-3 text-xs font-extrabold tracking-[.16em] text-orange-400">
          HARTINI ELECTRONIC
        </p>
        <h1 className="font-heading text-3xl font-bold sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-white/60">{text}</p>
      </div>
    </section>
  );
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="grid min-h-80 place-items-center rounded-2xl border border-dashed border-slate-300 p-8 text-center">
      <div>
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-slate-100 text-slate-400">
          <ShoppingBag size={28} />
        </span>
        <h2 className="mt-5 font-heading text-xl font-bold text-[#12285C]">{title}</h2>
        <p className="mt-2 text-sm text-slate-500">{text}</p>
        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  );
}

function Newsletter() {
  const [done, setDone] = useState(false);
  return (
    <section className="bg-[#FF7A1A] py-9 text-white">
      <div className="container flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-heading text-2xl font-bold">Promo pilihan, langsung ke inbox.</h2>
          <p className="mt-1 text-sm text-white/75">
            Dapatkan info katalog bulanan dan penawaran member.
          </p>
        </div>
        {done ? (
          <div className="flex items-center gap-2 rounded-xl bg-white/15 px-5 py-3 font-bold">
            <Check size={18} /> Terima kasih telah berlangganan
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setDone(true);
            }}
            className="flex w-full max-w-lg gap-2"
          >
            <input
              required
              type="email"
              className="min-w-0 flex-1 rounded-xl bg-white px-4 text-sm text-slate-800 outline-none"
              placeholder="Alamat email Anda"
            />
            <button className="min-h-12 rounded-xl bg-[#12285C] px-5 text-sm font-bold">
              Berlangganan
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-[#091A3D] text-white">
      <div className="container grid gap-9 py-12 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2">
          <Logo inverse />
          <p className="mt-5 max-w-sm text-sm leading-6 text-white/50">
            Belanja Elektronik Lengkap, Dekat di Rumah Anda. Produk resmi, pembayaran fleksibel, dan
            layanan yang dapat diandalkan.
          </p>
        </div>
        <FooterCol
          title="Belanja"
          items={[
            ["Semua Produk", "catalog"],
            ["Promo Aktif", "promo"],
            ["Simulator Cicilan", "installment"],
            ["Lokasi Cabang", "branches"],
          ]}
        />
        <FooterCol
          title="Tentang"
          items={[
            ["Tentang Kami", "about"],
            ["Program Member", "member"],
            ["Karir", "career"],
            ["Kontak", "contact"],
          ]}
        />
        <FooterCol
          title="Bantuan"
          items={[
            ["Pesanan Saya", "orders"],
            ["FAQ", "faq"],
            ["Garansi & Retur", "faq"],
            ["Pengiriman", "faq"],
            ["WhatsApp", "contact"],
          ]}
        />
      </div>
      <div className="border-t border-white/10">
        <div className="container flex flex-col gap-2 py-5 text-[11px] text-white/35 sm:flex-row sm:justify-between">
          <span>© 2027 HARTINI ELECTRONIC.</span>
          <span>Kebijakan Privasi • Syarat & Ketentuan</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, items }: { title: string; items: Array<[string, Page]> }) {
  return (
    <div>
      <h3 className="font-heading text-sm font-bold">{title}</h3>
      <div className="mt-4 space-y-3">
        {items.map(([label, page]) => (
          <button
            key={label}
            onClick={() => go(page)}
            className="block text-sm text-white/50 hover:text-white"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function StarRating({
  value,
  onChange,
  size = 18,
}: {
  value: number;
  onChange?: (value: number) => void;
  size?: number;
}) {
  return (
    <div
      className="flex gap-0.5"
      role={onChange ? "radiogroup" : "img"}
      aria-label={`Rating ${value} dari 5`}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const star = (
          <Star
            size={size}
            className={n <= value ? "fill-amber-400 text-amber-400" : "text-slate-300"}
          />
        );
        return onChange ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === value}
            aria-label={`${n} bintang`}
            onClick={() => onChange(n)}
            className="grid size-10 place-items-center rounded-lg transition hover:scale-110"
          >
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </div>
  );
}

const ratingLabels = ["", "Sangat buruk", "Kurang puas", "Cukup", "Puas", "Sangat puas"];

function ReviewForm({ onSubmit }: { onSubmit: (rating: number, comment: string) => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (rating) onSubmit(rating, comment.trim());
      }}
      className="mt-3 rounded-xl bg-[#F4F6FA] p-4"
    >
      <p className="text-xs font-bold text-slate-500">Bagaimana produk ini?</p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <StarRating value={rating} onChange={setRating} size={24} />
        {rating > 0 && (
          <span className="text-xs font-bold text-[#FF7A1A]">{ratingLabels[rating]}</span>
        )}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={300}
        className="field mt-2 min-h-20 py-3"
        placeholder="Ceritakan pengalaman Anda (opsional)"
        aria-label="Ulasan"
      />
      <Button type="submit" disabled={!rating} className="mt-3 w-full sm:w-auto">
        Kirim Ulasan
      </Button>
    </form>
  );
}

function ProductReviews({ reviews }: { reviews: Review[] }) {
  const [shown, setShown] = useState(5);
  const sorted = useMemo(
    () => [...reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [reviews],
  );
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  return (
    <section className="section pb-0">
      <div className="container">
        <SectionTitle
          eyebrow="ULASAN PEMBELI"
          title="Ulasan Pelanggan"
          text="Ulasan hanya dari pembeli yang pesanannya sudah diterima."
        />
        {reviews.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
            Belum ada ulasan untuk produk ini.
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
            <div className="rounded-2xl bg-[#F4F6FA] p-6 text-center">
              <strong className="font-heading text-4xl text-[#12285C]">{avg.toFixed(1)}</strong>
              <div className="mt-2 flex justify-center">
                <StarRating value={Math.round(avg)} />
              </div>
              <p className="mt-2 text-xs text-slate-500">{reviews.length} ulasan</p>
            </div>
            <div className="space-y-3">
              {sorted.slice(0, shown).map((r) => (
                <article key={r.id} className="rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <strong className="text-sm text-[#12285C]">
                      {r.customer || "Pembeli HARTINI"}
                    </strong>
                    <span className="text-xs text-slate-400">
                      {new Date(r.createdAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="mt-1">
                    <StarRating value={r.rating} size={14} />
                  </div>
                  {r.comment && (
                    <p className="mt-2 text-sm leading-6 text-slate-600">{r.comment}</p>
                  )}
                  {r.adminReply && (
                    <p className="mt-3 rounded-lg bg-[#F4F6FA] p-3 text-xs leading-5 text-slate-600">
                      <strong className="text-[#12285C]">Balasan HARTINI: </strong>
                      {r.adminReply}
                    </p>
                  )}
                </article>
              ))}
              {sorted.length > shown && (
                <Button variant="outline" onClick={() => setShown(shown + 10)}>
                  Tampilkan ulasan lainnya ({sorted.length - shown})
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

const TIER_STYLE: Record<string, string> = {
  Bronze: "bg-[#F3E3D3] text-[#8A4B14]",
  Silver: "bg-slate-200 text-slate-700",
  Gold: "bg-amber-100 text-amber-800",
  Platinum: "bg-[#12285C] text-white",
};

function ThemeButton() {
  const dark = useDark();
  return (
    <button
      onClick={() => setDark(!dark)}
      className="icon-button"
      aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      title={dark ? "Mode terang" : "Mode gelap"}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}

function AccountButton() {
  const me = useCustomer();
  return (
    <button
      onClick={() => go("account")}
      className="icon-button"
      aria-label={me ? `Akun ${me.name}` : "Masuk atau daftar"}
      title={me ? me.name : "Masuk"}
    >
      {me ? (
        me.picture ? (
          <img
            src={me.picture}
            alt=""
            className="size-7 rounded-full"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="grid size-7 place-items-center rounded-full bg-[#12285C] text-xs font-bold text-white">
            {me.name.slice(0, 1).toUpperCase()}
          </span>
        )
      ) : (
        <UserRound size={20} />
      )}
    </button>
  );
}

function GoogleSignIn({ onProfile }: { onProfile: (p: GoogleProfile) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!ref.current) return;
    renderGoogleButton(ref.current, onProfile).catch((e: Error) =>
      setError(
        e.message === "NO_CLIENT_ID"
          ? "Login Google belum diaktifkan. Admin perlu mengisi Google Client ID (VITE_GOOGLE_CLIENT_ID)."
          : "Tombol Google gagal dimuat. Periksa koneksi lalu muat ulang halaman.",
      ),
    );
  }, []);
  return (
    <div>
      <div ref={ref} className="min-h-11" />
      {error && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
          {error}
        </p>
      )}
    </div>
  );
}

function LinkExisting({
  profile,
  onBack,
  onDone,
}: {
  profile: GoogleProfile;
  onBack: () => void;
  onDone: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [match, setMatch] = useState<Customer | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-3">
      <h2 className="font-heading text-lg font-bold text-[#12285C]">Hubungkan pelanggan lama</h2>
      <p className="text-sm text-slate-500">
        Masukkan No. HP yang Anda berikan saat belanja di toko. Riwayat belanja, tingkat member, dan
        poin Anda akan tersambung ke <b>{profile.email}</b>.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setMatch(await findByPhone(phone));
          setBusy(false);
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          id="link-phone"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setMatch(undefined);
          }}
          className="field flex-1"
          placeholder="No. HP, mis. 0812xxxxxxx"
          inputMode="tel"
          required
          aria-label="No. HP"
        />
        <Button type="submit" variant="outline" disabled={busy}>
          {busy ? "Mencari…" : "Cari"}
        </Button>
      </form>
      {match === null && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
          No. HP tidak ditemukan di data pelanggan. Periksa nomornya, atau daftar sebagai pelanggan
          baru.
        </p>
      )}
      {match && (
        <div className="rounded-xl border border-[#12285C] bg-[#F4F6FA] p-4 text-sm">
          <p>
            Ditemukan: <b>{maskName(match.name)}</b> • {match.id} • cabang {match.branch}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tingkat {tierFor(match.baseTotal)} • {match.baseTrx} transaksi
            {match.googleLinked && ` • sudah terhubung ke ${match.email}`}
          </p>
          <p className="mt-2 text-[11px] text-slate-500">
            Di sistem sungguhan, langkah ini wajib diverifikasi dengan kode OTP ke No. HP tersebut.
          </p>
          <Button
            className="mt-3"
            onClick={() => {
              linkGoogle(match, profile);
              onDone();
            }}
          >
            Ya, ini saya. Hubungkan
          </Button>
        </div>
      )}
      <Button variant="ghost" onClick={onBack}>
        Kembali
      </Button>
    </div>
  );
}

/** Tiruan jendela "Pilih akun" Google untuk demo, memakai email di sheet Pelanggan. */
function GoogleChooser({
  customers,
  samples,
  onPick,
  onClose,
}: {
  customers: Customer[];
  samples: Customer[];
  onPick: (p: GoogleProfile) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [other, setOther] = useState(false);
  const needle = q.trim().toLowerCase();
  const list = needle
    ? customers
        .filter((c) => `${c.name} ${c.email} ${c.id}`.toLowerCase().includes(needle))
        .slice(0, 8)
    : samples;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilih akun Google (simulasi)"
      className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-100 p-5">
          <p className="text-xs font-bold text-[#4285F4]">G · Simulasi Login dengan Google</p>
          <h2 className="mt-2 font-heading text-xl font-bold text-slate-800">Pilih akun</h2>
          <p className="text-sm text-slate-500">untuk melanjutkan ke Hartini Electronic</p>
        </div>
        {!other ? (
          <div className="p-3">
            <input
              id="chooser-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="field mb-2"
              placeholder="Cari nama, email, atau ID pelanggan"
              aria-label="Cari akun"
              autoFocus
            />
            {!needle && (
              <p className="px-2 pb-1 text-[11px] text-slate-400">
                Contoh satu pelanggan per tingkat member
              </p>
            )}
            <ul className="max-h-80 overflow-y-auto">
              {list.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => onPick({ email: c.email, name: c.name, sub: `sim-${c.id}` })}
                    className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-slate-50"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#12285C] text-sm font-bold text-white">
                      {c.name.slice(0, 1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm text-slate-800">{c.name}</strong>
                      <span className="block truncate text-xs text-slate-500">{c.email}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${TIER_STYLE[tierFor(c.baseTotal)]}`}
                    >
                      {tierFor(c.baseTotal)}
                    </span>
                  </button>
                </li>
              ))}
              {needle && list.length === 0 && (
                <li className="p-3 text-sm text-slate-500">Tidak ada pelanggan yang cocok.</li>
              )}
            </ul>
            <button
              onClick={() => setOther(true)}
              className="mt-1 w-full rounded-xl p-3 text-left text-sm font-semibold text-[#4285F4] hover:bg-slate-50"
            >
              Gunakan akun lain
            </button>
          </div>
        ) : (
          <form
            className="grid gap-3 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              onPick({
                email: String(f.get("email")).trim(),
                name: String(f.get("name")).trim(),
                sub: `sim-${Date.now()}`,
              });
            }}
          >
            <input
              id="chooser-email"
              name="email"
              type="email"
              required
              className="field"
              placeholder="Email Google, mis. nama@gmail.com"
              aria-label="Email"
            />
            <input
              id="chooser-name"
              name="name"
              required
              className="field"
              placeholder="Nama di akun Google"
              aria-label="Nama"
            />
            <Button type="submit">Lanjutkan</Button>
            <Button variant="ghost" onClick={() => setOther(false)}>
              Kembali
            </Button>
          </form>
        )}
        <p className="border-t border-slate-100 p-3 text-center text-[11px] text-slate-400">
          Simulasi untuk demo. Login Google asli ada di sebelah kiri.
        </p>
      </div>
    </div>
  );
}

function AccountPage({
  orders,
  initialMode = "customer",
  onAdminLogin = () => go("admin"),
}: {
  orders: Order[];
  initialMode?: "customer" | "admin";
  onAdminLogin?: (s: AdminSession) => void;
}) {
  const me = useCustomer();
  const [who, setWho] = useState<"customer" | "admin">(initialMode);
  const excel = useExcelCustomers();
  const [pending, setPending] = useState<GoogleProfile | null>(null);
  const [mode, setMode] = useState<"ask" | "new" | "link">("ask");
  const [checking, setChecking] = useState(false);
  const [chooser, setChooser] = useState(false);
  const onProfile = async (p: GoogleProfile) => {
    setChecking(true);
    const found = await findByEmail(p.email);
    setChecking(false);
    // email Google cocok dengan pelanggan lama: langsung masuk & tandai terhubung
    if (found)
      saveAccount({
        ...found,
        picture: p.picture ?? found.picture,
        googleLinked: found.source === "excel" ? true : found.googleLinked,
      });
    else {
      setMode("ask");
      setPending(p);
    }
  };
  // satu contoh pelanggan aktif perorangan per tier, dari sheet Pelanggan
  const samples = useMemo(() => {
    if (!excel) return [];
    return params.tiers
      .map((t) =>
        excel.find(
          (c) =>
            c.type === "Perorangan" &&
            tierFor(c.baseTotal) === t.name &&
            c.lastPurchase &&
            c.lastPurchase >= "2027-10-01",
        ),
      )
      .filter((c): c is Customer => !!c);
  }, [excel]);

  if (me && who === "customer") {
    const m = membershipOf(me, orders);
    const pct = m.next ? Math.min(1, m.total / m.next.min) : 1;
    return (
      <main>
        <PageHero
          title="Akun Saya"
          text="Profil pelanggan, tingkat member, dan poin belanja Anda."
        />
        <section className="container section grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="rounded-2xl border border-slate-200 p-6">
            <div className="flex flex-wrap items-center gap-4">
              {me.picture ? (
                <img
                  src={me.picture}
                  alt=""
                  className="size-14 rounded-full"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="grid size-14 place-items-center rounded-full bg-[#12285C] font-heading text-xl font-bold text-white">
                  {me.name.slice(0, 1)}
                </span>
              )}
              <div className="min-w-0">
                <h2 className="font-heading text-xl font-bold text-[#12285C]">{me.name}</h2>
                <p className="text-sm text-slate-500">
                  {me.id} •{" "}
                  {me.source === "google"
                    ? "Akun Google baru"
                    : me.googleLinked
                      ? "Pelanggan lama, terhubung Google"
                      : "Pelanggan database 2027"}
                </p>
              </div>
            </div>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                ["Email", me.email],
                ...(me.excelEmail && me.excelEmail !== me.email
                  ? [["Email lama (database)", me.excelEmail]]
                  : []),
                ["No. HP", me.phone],
                ["Kota", `${me.city}, ${provinceOf(me)}`],
                ["Cabang asal", me.branch],
                ["Tipe pelanggan", me.type],
                [
                  "Tanggal bergabung",
                  new Date(me.joined).toLocaleDateString("id-ID", { dateStyle: "long" }),
                ],
                ["Alamat", me.address],
              ].map(([k, v]) => (
                <div key={k} className={k === "Alamat" ? "sm:col-span-2" : ""}>
                  <dt className="text-xs font-bold uppercase tracking-wide text-slate-400">{k}</dt>
                  <dd className="mt-1 break-words text-sm text-slate-700">{v || "-"}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={() => go("orders")}>Pesanan Saya</Button>
              <Button variant="outline" onClick={signOut}>
                Keluar
              </Button>
              <Button variant="ghost" onClick={() => setWho("admin")}>
                Masuk sebagai Admin / Staff
              </Button>
            </div>
          </div>
          <aside className="h-fit rounded-2xl border border-slate-200 p-6">
            <p className="text-xs font-extrabold uppercase tracking-[.12em] text-slate-500">
              Tingkat member
            </p>
            <span
              className={`mt-3 inline-block rounded-xl px-4 py-2 font-heading text-2xl font-bold ${TIER_STYLE[m.tier]}`}
            >
              {m.tier}
            </span>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Total belanja</dt>
                <dd className="font-bold text-[#12285C]">{formatPrice(m.total)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Poin member</dt>
                <dd className="font-bold text-[#12285C]">{m.points.toLocaleString("id-ID")}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Jumlah transaksi</dt>
                <dd className="font-bold text-[#12285C]">{m.trx}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="font-bold text-[#12285C]">{m.status}</dd>
              </div>
            </dl>
            {m.next ? (
              <div className="mt-5">
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-[#FF7A1A]"
                    style={{ width: `${pct * 100}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Belanja {formatPrice(m.next.min - m.total)} lagi untuk naik ke {m.next.name}.
                </p>
              </div>
            ) : (
              <p className="mt-5 text-xs text-slate-500">Anda sudah di tingkat tertinggi.</p>
            )}
            <p className="mt-4 text-[11px] text-slate-400">
              1 poin setiap belanja {formatPrice(params.rpPerPoint)}. Tingkat dihitung dari total
              belanja, sesuai aturan di database.
            </p>
          </aside>
        </section>
      </main>
    );
  }

  return (
    <main>
      <PageHero
        title="Masuk"
        text={
          who === "customer"
            ? "Gunakan akun Google Anda. Pelanggan baru otomatis terdaftar sebagai member Bronze."
            : "Khusus Direktur, Kepala Cabang, dan Staff HARTINI ELECTRONIC."
        }
      />
      <div className="container pt-8">
        <div
          role="tablist"
          aria-label="Masuk sebagai"
          className="inline-flex rounded-2xl bg-[#F4F6FA] p-1.5"
        >
          {(
            [
              ["customer", "Pelanggan"],
              ["admin", "Admin / Staff"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={who === k}
              onClick={() => setWho(k)}
              className={`rounded-xl px-5 py-2.5 text-sm font-bold ${who === k ? "bg-[#12285C] text-white" : "text-slate-600"}`}
            >
              Masuk sebagai {label}
            </button>
          ))}
        </div>
      </div>
      {who === "admin" ? (
        <section className="container section pt-6">
          <AdminLoginForm onSuccess={onAdminLogin} />
        </section>
      ) : (
        <section className="container section grid gap-6 pt-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 p-6">
            {!pending ? (
              <>
                <h2 className="font-heading text-lg font-bold text-[#12285C]">
                  Masuk dengan Google
                </h2>
                <p className="mb-5 mt-2 text-sm text-slate-500">
                  Satu klik, tanpa password baru. Kami hanya mengambil nama, email, dan foto profil
                  Anda.
                </p>
                <GoogleSignIn onProfile={onProfile} />
                {checking && <p className="mt-3 text-xs text-slate-500">Memeriksa akun…</p>}
              </>
            ) : mode === "ask" ? (
              <div className="grid gap-3">
                <h2 className="font-heading text-lg font-bold text-[#12285C]">
                  Email belum terdaftar
                </h2>
                <p className="text-sm text-slate-500">
                  <b>{pending.email}</b> belum terhubung ke data pelanggan HARTINI. Apakah Anda
                  pernah belanja di toko kami sebelumnya?
                </p>
                <Button onClick={() => setMode("link")}>Ya, saya pelanggan lama</Button>
                <Button variant="outline" onClick={() => setMode("new")}>
                  Belum, daftar sebagai pelanggan baru
                </Button>
                <Button variant="ghost" onClick={() => setPending(null)}>
                  Batal
                </Button>
              </div>
            ) : mode === "link" ? (
              <LinkExisting
                profile={pending}
                onBack={() => setMode("ask")}
                onDone={() => setPending(null)}
              />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const v = (k: string) => String(f.get(k) || "").trim();
                  saveAccount({
                    id: nextCustomerId(),
                    name: v("name"),
                    email: pending.email,
                    phone: v("phone"),
                    city: v("city"),
                    province: v("province"),
                    branch: v("branch"),
                    address: v("address"),
                    type: v("type") === "Korporat" ? "Korporat" : "Perorangan",
                    joined: new Date().toISOString().slice(0, 10),
                    baseTotal: 0,
                    baseTrx: 0,
                    lastPurchase: null,
                    source: "google",
                    picture: pending.picture,
                  });
                  setPending(null);
                }}
                className="grid gap-3"
              >
                <h2 className="font-heading text-lg font-bold text-[#12285C]">Lengkapi profil</h2>
                <p className="text-sm text-slate-500">
                  Masuk sebagai <b>{pending.email}</b>. Data ini dipakai untuk pengiriman dan
                  program member.
                </p>
                <input
                  id="acc-name"
                  name="name"
                  className="field"
                  defaultValue={pending.name}
                  placeholder="Nama lengkap"
                  required
                  aria-label="Nama lengkap"
                />
                <input
                  id="acc-phone"
                  name="phone"
                  className="field"
                  placeholder="No. HP (mis. 0812xxxxxxx)"
                  required
                  pattern="0[0-9]{9,12}"
                  aria-label="No. HP"
                />
                <input
                  id="acc-city"
                  name="city"
                  className="field"
                  placeholder="Kota / kabupaten"
                  required
                  aria-label="Kota"
                />
                <select
                  id="acc-province"
                  name="province"
                  className="field"
                  aria-label="Provinsi"
                  defaultValue="DKI Jakarta"
                >
                  {provinces.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
                <select
                  id="acc-branch"
                  name="branch"
                  className="field"
                  aria-label="Cabang terdekat"
                  defaultValue="Jakarta"
                >
                  {branches.map((b) => (
                    <option key={b.code} value={b.branch}>
                      Cabang terdekat: {b.branch}
                    </option>
                  ))}
                </select>
                <select id="acc-type" name="type" className="field" aria-label="Tipe pelanggan">
                  <option>Perorangan</option>
                  <option>Korporat</option>
                </select>
                <textarea
                  id="acc-address"
                  name="address"
                  className="field min-h-20"
                  placeholder="Alamat lengkap"
                  required
                  aria-label="Alamat"
                />
                <div className="flex flex-wrap gap-3">
                  <Button type="submit">Simpan & masuk</Button>
                  <Button variant="ghost" onClick={() => setPending(null)}>
                    Batal
                  </Button>
                </div>
              </form>
            )}
          </div>
          <div className="rounded-2xl bg-[#F4F6FA] p-6">
            <h2 className="font-heading text-lg font-bold text-[#12285C]">
              Simulasi login Google pelanggan lama
            </h2>
            <p className="mb-5 mt-2 text-sm text-slate-500">
              Untuk demo tanpa akun Google sungguhan. Pilih salah satu dari 3.808 pelanggan di sheet
              Pelanggan, seolah-olah mereka masuk memakai akun Google dengan email yang tercatat.
              Alurnya sama persis dengan login Google asli.
            </p>
            <Button onClick={() => setChooser(true)} className="w-full" disabled={!excel}>
              <span className="grid size-5 place-items-center rounded-full bg-white text-[11px] font-black text-[#4285F4]">
                G
              </span>
              Pilih akun (simulasi Google)
            </Button>
            <p className="mt-4 text-[11px] leading-5 text-slate-500">
              Ingin mencoba pelanggan lama yang memakai Gmail baru? Di jendela simulasi pilih
              “Gunakan akun lain”, isi email baru, lalu hubungkan memakai No. HP pelanggan dari
              Excel.
            </p>
          </div>
          {chooser && excel && (
            <GoogleChooser
              customers={excel}
              samples={samples}
              onClose={() => setChooser(false)}
              onPick={(p) => {
                setChooser(false);
                onProfile(p);
              }}
            />
          )}
        </section>
      )}
    </main>
  );
}

function OrdersPage({
  orders,
  reviews,
  advance,
  submitReview,
}: {
  orders: Order[];
  reviews: Review[];
  advance: (orderId: string) => void;
  submitReview: (order: Order, productId: string, rating: number, comment: string) => void;
}) {
  const steps = (o: Order) => [
    "Diproses",
    o.delivery === "Kirim ke alamat" ? "Dalam Pengiriman" : "Siap Diambil",
    "Selesai",
  ];
  return (
    <main>
      <PageHero
        title="Pesanan Saya"
        text="Pantau status pesanan dan beri rating setelah barang terkirim atau diambil."
      />
      <section className="section">
        <div className="container max-w-4xl space-y-5">
          {orders.length === 0 && (
            <EmptyState
              title="Belum ada pesanan"
              text="Pesanan Anda akan muncul di sini setelah checkout."
              action={<Button onClick={() => go("catalog")}>Mulai Belanja</Button>}
            />
          )}
          {orders.map((order) => {
            const flow = steps(order);
            const current = flow.indexOf(order.status);
            const next = nextStatus(order);
            const done = order.status === "Selesai";
            const doneLabel =
              order.delivery === "Kirim ke alamat"
                ? "Barang telah diterima"
                : "Barang telah diambil";
            return (
              <article key={order.id} className="rounded-2xl border border-slate-200 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold tracking-wider text-[#FF7A1A]">
                      {order.id}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(order.createdAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}{" "}
                      • {order.delivery} • {order.payment}
                      {order.shippingFee ? ` • ongkir ${formatPrice(order.shippingFee)}` : ""}
                    </p>
                  </div>
                  <strong className="font-heading text-lg text-[#12285C]">
                    {formatPrice(order.total)}
                  </strong>
                </div>

                <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Status pesanan">
                  {flow.map((label, i) => (
                    <li key={label} className="text-center">
                      <div
                        className={`h-1.5 rounded-full ${i <= current ? "bg-[#FF7A1A]" : "bg-slate-200"}`}
                      />
                      <span
                        className={`mt-2 block text-[11px] font-bold ${i <= current ? "text-[#12285C]" : "text-slate-400"}`}
                      >
                        {i === 2
                          ? order.delivery === "Kirim ke alamat"
                            ? "Terkirim"
                            : "Sudah Diambil"
                          : label}
                      </span>
                    </li>
                  ))}
                </ol>

                {order.trackingNumber && (
                  <p className="mt-4 flex items-center gap-2 rounded-lg bg-[#F4F6FA] px-3 py-2 text-xs text-slate-600">
                    <Truck size={14} /> Kurir {order.courier} • No. resi{" "}
                    <strong>{order.trackingNumber}</strong>
                  </p>
                )}
                <div className="mt-5 space-y-3">
                  {order.items.map((item) => {
                    const review = reviews.find(
                      (r) => r.orderId === order.id && r.productId === item.productId,
                    );
                    return (
                      <div key={item.productId} className="rounded-xl border border-slate-100 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <button
                              onClick={() => go("detail", item.productId)}
                              className="text-left text-sm font-bold text-[#12285C] hover:text-[#FF7A1A]"
                            >
                              {item.name}
                            </button>
                            <p className="mt-1 text-xs text-slate-500">
                              {item.qty} x {formatPrice(item.price)}
                            </p>
                          </div>
                          {review && (
                            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                              Sudah dinilai
                            </span>
                          )}
                        </div>
                        {review && (
                          <div className="mt-2">
                            <StarRating value={review.rating} size={16} />
                            {review.comment && (
                              <p className="mt-1 text-sm text-slate-600">“{review.comment}”</p>
                            )}
                          </div>
                        )}
                        {done && !review && (
                          <ReviewForm
                            onSubmit={(rating, comment) =>
                              submitReview(order, item.productId, rating, comment)
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {done ? (
                  <p className="mt-4 flex items-center gap-2 text-xs font-bold text-emerald-600">
                    <Check size={15} /> {doneLabel}. Terima kasih sudah berbelanja!
                  </p>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button onClick={() => advance(order.id)} variant="outline">
                      {next === "Selesai"
                        ? order.delivery === "Kirim ke alamat"
                          ? "Konfirmasi Barang Diterima"
                          : "Konfirmasi Sudah Diambil"
                        : `Demo: ubah status ke ${next}`}
                    </Button>
                    <span className="text-xs text-slate-400">
                      Rating dapat diberikan setelah barang{" "}
                      {order.delivery === "Kirim ke alamat" ? "diterima" : "diambil"}.
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}

const rpShort = (n: number) =>
  n >= 1e12
    ? `Rp ${(n / 1e12).toFixed(2).replace(".", ",")} T`
    : n >= 1e9
      ? `Rp ${(n / 1e9).toFixed(2).replace(".", ",")} M`
      : n >= 1e6
        ? `Rp ${(n / 1e6).toFixed(1).replace(".", ",")} jt`
        : formatPrice(n);

const couriers = ["Kurir HARTINI", "JNE", "J&T Express", "SiCepat", "AnterAja"];
const ADMIN_PIN = "admin123"; // demo saja; ganti dengan Supabase Auth + role admin.

function AdminStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 p-5">
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className="mt-2 font-heading text-2xl font-extrabold text-[#12285C]">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

function BarRow({
  label,
  value,
  max,
  text,
}: {
  label: string;
  value: number;
  max: number;
  text: string;
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between gap-3 text-xs">
        <span className="font-semibold text-slate-600">{label}</span>
        <span className="text-slate-500">{text}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100">
        <div
          className="h-2 rounded-full bg-[#FF7A1A]"
          style={{ width: `${Math.max(2, (value / max) * 100)}%` }}
        />
      </div>
    </div>
  );
}

function LoadingBlock({ error }: { error?: boolean }) {
  return error ? (
    <p role="alert" className="rounded-2xl border border-red-200 p-6 text-sm text-red-600">
      Data penjualan gagal dimuat. Muat ulang halaman.
    </p>
  ) : (
    <div className="space-y-3" aria-busy="true">
      <div className="skeleton h-28 rounded-2xl" />
      <div className="skeleton h-64 rounded-2xl" />
    </div>
  );
}

function AdminSales({
  report,
  orders,
  onDemo,
  scopeLabel = "Seluruh cabang",
}: {
  report: Report | null;
  orders: Order[];
  onDemo: () => void;
  scopeLabel?: string;
}) {
  const [statusFilter, setStatusFilter] = useState("Semua");
  const allMonths = MONTHS.map((_, i) => i);
  const all = useMemo(() => (report ? pnl(report, report.branches, allMonths) : null), [report]);
  const monthly = useMemo(
    () => (report ? allMonths.map((m) => pnl(report, report.branches, [m])) : []),
    [report],
  );
  const perBranch = useMemo(
    () =>
      report
        ? report.branches
            .map((b) => ({ name: b, ...pnl(report, [b], allMonths) }))
            .sort((x, y) => y.dpp - x.dpp)
        : [],
    [report],
  );
  const onlineRevenue = orders.reduce((sum, o) => sum + o.total, 0);
  const sold: Record<string, { name: string; qty: number; revenue: number }> = {};
  orders.forEach((o) =>
    o.items.forEach((i) => {
      const e = (sold[i.productId] ||= { name: i.name, qty: 0, revenue: 0 });
      e.qty += i.qty;
      e.revenue += i.qty * i.price;
    }),
  );
  const best = Object.values(sold)
    .sort((x, y) => y.qty - x.qty)
    .slice(0, 5);
  const shown = orders.filter((o) => statusFilter === "Semua" || o.status === statusFilter);
  const cats = report
    ? Object.entries(report.categories)
        .sort((x, y) => y[1].omzet - x[1].omzet)
        .slice(0, 8)
    : [];
  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-heading text-lg font-bold text-[#12285C]">Ringkasan Penjualan 2027</h2>
        <p className="mt-1 text-xs text-slate-500">
          {scopeLabel} • data workbook + pesanan online (menambah) − retur selesai (mengurangi)
        </p>
        {!all ? (
          <div className="mt-4">
            <LoadingBlock />
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <AdminStat
              label="Penjualan (tanpa PPN)"
              value={rpShort(all.dpp)}
              hint={`Termasuk PPN ${rpShort(all.net + all.svc)} − PPN ${rpShort(all.ppn)}`}
            />
            <AdminStat
              label="Penjualan online (+)"
              value={rpShort(all.onlineGross)}
              hint={`${orders.length} pesanan masuk`}
            />
            <AdminStat label="Retur (−)" value={rpShort(all.returns)} hint="Mengurangi omzet" />
            <AdminStat
              label="Laba kotor"
              value={rpShort(all.grossProfit)}
              hint={`Margin ${(all.grossMargin * 100).toFixed(1).replace(".", ",")}%`}
            />
            <AdminStat label="Transaksi" value={all.trx.toLocaleString("id-ID")} />
            <AdminStat label="Unit terjual (neto)" value={all.qty.toLocaleString("id-ID")} />
          </div>
        )}
      </div>

      {report && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 p-5">
              <h3 className="font-heading font-bold text-[#12285C]">Penjualan per bulan</h3>
              <div
                className="mt-5 flex h-48 items-end gap-1.5"
                role="img"
                aria-label="Grafik penjualan per bulan tanpa PPN"
              >
                {monthly.map((m, i) => (
                  <div
                    key={i}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                    title={`${MONTHS[i]}: ${rpShort(m.dpp)}`}
                  >
                    <div
                      className="w-full rounded-t-md bg-[#12285C] transition group-hover:bg-[#FF7A1A]"
                      style={{
                        height: `${Math.max(2, (m.dpp / Math.max(...monthly.map((x) => x.dpp), 1)) * 88)}%`,
                      }}
                    />
                    <span className="text-[9px] font-bold text-slate-400">
                      {MONTHS[i].slice(0, 3)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-2xl border border-slate-200 p-5">
              <h3 className="font-heading font-bold text-[#12285C]">Penjualan per kategori</h3>
              <div className="mt-4 space-y-3">
                {cats.map(([name, c]) => (
                  <BarRow
                    key={name}
                    label={name}
                    value={c.omzet}
                    max={cats[0][1].omzet}
                    text={rpShort(dppOf(c.omzet))}
                  />
                ))}
              </div>
            </section>
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200">
            <h3 className="p-5 font-heading font-bold text-[#12285C]">
              Cabang dengan penjualan tertinggi
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-[#F4F6FA] text-xs text-slate-500">
                  <tr>
                    <th className="p-3">Cabang</th>
                    <th className="p-3 text-right">Transaksi</th>
                    <th className="p-3 text-right">Retur</th>
                    <th className="p-3 text-right">Penjualan (DPP)</th>
                  </tr>
                </thead>
                <tbody>
                  {perBranch.slice(0, 8).map((b) => (
                    <tr key={b.name} className="border-t border-slate-100">
                      <td className="p-3 font-semibold">{b.name}</td>
                      <td className="p-3 text-right">{b.trx.toLocaleString("id-ID")}</td>
                      <td className="p-3 text-right text-slate-500">{rpShort(b.returns)}</td>
                      <td className="p-3 text-right font-bold">{rpShort(b.dpp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#12285C]">Pesanan Toko Online</h2>
            <p className="mt-1 text-xs text-slate-500">
              {orders.length} pesanan • {formatPrice(onlineRevenue)} — setiap pesanan baru otomatis
              menambah omzet cabangnya
            </p>
          </div>
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="field min-h-11 w-auto text-xs"
              aria-label="Filter status"
            >
              {["Semua", "Diproses", "Dalam Pengiriman", "Siap Diambil", "Selesai"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <Button variant="outline" onClick={onDemo} className="text-xs">
              Tambah data contoh
            </Button>
          </div>
        </div>
        {best.length > 0 && (
          <div className="mt-4 rounded-2xl bg-[#F4F6FA] p-5">
            <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Produk terlaris online
            </h3>
            <div className="space-y-3">
              {best.map((x) => (
                <BarRow
                  key={x.name}
                  label={x.name}
                  value={x.qty}
                  max={best[0].qty}
                  text={`${x.qty} unit • ${rpShort(x.revenue)}`}
                />
              ))}
            </div>
          </div>
        )}
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
          {shown.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              Belum ada pesanan. Gunakan checkout atau “Tambah data contoh”.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="bg-[#F4F6FA] text-xs text-slate-500">
                  <tr>
                    <th className="p-3">No. pesanan</th>
                    <th className="p-3">Pembeli</th>
                    <th className="p-3">Cabang</th>
                    <th className="p-3">Item</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((o) => (
                    <tr key={o.id} className="border-t border-slate-100">
                      <td className="p-3 font-bold text-[#12285C]">{o.id}</td>
                      <td className="p-3">{o.customer || "-"}</td>
                      <td className="p-3 text-slate-500">{o.branch || "Jakarta"}</td>
                      <td className="p-3 text-slate-500">
                        {o.items.reduce((sum, i) => sum + i.qty, 0)} unit
                      </td>
                      <td className="p-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold">
                          {o.status}
                        </span>
                      </td>
                      <td className="p-3 text-right font-bold">{formatPrice(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function AdminReviews({
  reviews: allReviews,
  update,
  branch,
}: {
  reviews: Review[];
  update: (id: string, patch: Partial<Review>) => void;
  branch?: string;
}) {
  const reviews = branch ? allReviews.filter((r) => r.branch === branch) : allReviews;
  const [limit, setLimit] = useState(20);
  const [rating, setRating] = useState("Semua");
  const [q, setQ] = useState("");
  const [replying, setReplying] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const nameOf = (id: string) => products.find((p) => p.id === id)?.name || id;
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const perProduct = Object.entries(
    reviews.reduce<Record<string, number[]>>(
      (acc, r) => ((acc[r.productId] ||= []).push(r.rating), acc),
      {},
    ),
  ).map(([id, list]) => ({
    id,
    avg: list.reduce((a, b) => a + b, 0) / list.length,
    n: list.length,
  }));
  const shown = reviews
    .filter(
      (r) =>
        (rating === "Semua" || r.rating === Number(rating)) &&
        (!q ||
          `${nameOf(r.productId)} ${r.customer} ${r.orderId}`
            .toLowerCase()
            .includes(q.toLowerCase())),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Total ulasan" value={String(reviews.length)} />
        <AdminStat
          label="Rata-rata rating"
          value={reviews.length ? avg.toFixed(1).replace(".", ",") : "-"}
        />
        <AdminStat
          label="Rating 1–2 bintang"
          value={String(reviews.filter((r) => r.rating <= 2).length)}
          hint="Perlu ditindaklanjuti"
        />
        <AdminStat label="Disembunyikan" value={String(reviews.filter((r) => r.hidden).length)} />
      </div>
      {perProduct.length > 0 && (
        <section className="rounded-2xl border border-slate-200 p-5">
          <h3 className="font-heading font-bold text-[#12285C]">Rating per produk</h3>
          <div className="mt-4 space-y-3">
            {perProduct
              .sort((a, b) => b.avg - a.avg)
              .map((p) => (
                <BarRow
                  key={p.id}
                  label={nameOf(p.id)}
                  value={p.avg}
                  max={5}
                  text={`${p.avg.toFixed(1)} • ${p.n} ulasan`}
                />
              ))}
          </div>
        </section>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="field"
          placeholder="Cari nama produk..."
          aria-label="Cari produk"
        />
        <select
          value={rating}
          onChange={(e) => setRating(e.target.value)}
          className="field sm:w-48"
          aria-label="Filter rating"
        >
          {["Semua", "5", "4", "3", "2", "1"].map((x) => (
            <option key={x} value={x}>
              {x === "Semua" ? "Semua rating" : `${x} bintang`}
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 ? (
        <EmptyState
          title="Belum ada ulasan"
          text="Ulasan muncul setelah pembeli menilai pesanan yang sudah selesai."
        />
      ) : (
        <div className="space-y-3">
          {shown.slice(0, limit).map((r) => (
            <article
              key={r.id}
              className={`rounded-2xl border p-5 ${r.hidden ? "border-dashed border-slate-300 opacity-70" : "border-slate-200"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#12285C]">{nameOf(r.productId)}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {r.customer || "Pembeli"} • {r.orderId} • {r.branch ?? "Online"} •{" "}
                    {new Date(r.createdAt).toLocaleDateString("id-ID")}
                  </p>
                </div>
                <StarRating value={r.rating} size={16} />
              </div>
              {r.comment && <p className="mt-2 text-sm text-slate-600">“{r.comment}”</p>}
              {r.adminReply && replying !== r.id && (
                <p className="mt-3 rounded-lg bg-[#F4F6FA] p-3 text-xs">
                  <strong>Balasan: </strong>
                  {r.adminReply}
                </p>
              )}
              {replying === r.id ? (
                <div className="mt-3">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="field min-h-20 py-3"
                    placeholder="Tulis balasan untuk pembeli"
                    aria-label="Balasan"
                  />
                  <div className="mt-2 flex gap-2">
                    <Button
                      className="text-xs"
                      onClick={() => {
                        update(r.id, { adminReply: draft.trim() || undefined });
                        setReplying(null);
                      }}
                    >
                      Simpan Balasan
                    </Button>
                    <Button variant="ghost" className="text-xs" onClick={() => setReplying(null)}>
                      Batal
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    className="min-h-10 text-xs"
                    onClick={() => {
                      setReplying(r.id);
                      setDraft(r.adminReply || "");
                    }}
                  >
                    {r.adminReply ? "Ubah Balasan" : "Balas"}
                  </Button>
                  <Button
                    variant="ghost"
                    className="min-h-10 text-xs"
                    onClick={() => update(r.id, { hidden: !r.hidden })}
                  >
                    {r.hidden ? "Tampilkan di Situs" : "Sembunyikan"}
                  </Button>
                </div>
              )}
            </article>
          ))}
          {shown.length > limit && (
            <Button variant="outline" onClick={() => setLimit(limit + 30)}>
              Tampilkan lagi ({(shown.length - limit).toLocaleString("id-ID")} ulasan tersisa)
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

type Ledger = ReturnType<typeof useLedgerStore>;
const returnReasons = [
  "Barang rusak / cacat",
  "Tidak sesuai pesanan",
  "Salah tipe / ukuran",
  "Pembeli berubah pikiran",
  "Garansi tukar unit",
];

function ReturnDialog({
  title,
  maxQty,
  unit,
  onClose,
  onConfirm,
}: {
  title: string;
  maxQty: number;
  unit: number;
  onClose: () => void;
  onConfirm: (qty: number, reason: string) => void;
}) {
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState(returnReasons[0]);
  return (
    <div
      className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Proses retur"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(qty, reason);
        }}
        className="w-full max-w-md rounded-2xl bg-white p-6"
      >
        <h3 className="font-heading text-lg font-bold text-[#12285C]">Proses Retur</h3>
        <p className="mt-1 text-xs text-slate-500">{title}</p>
        <label className="mt-4 block text-xs font-bold text-slate-500">
          Jumlah unit diretur (maks. {maxQty})
          <input
            type="number"
            min={1}
            max={maxQty}
            value={qty}
            onChange={(e) => setQty(Math.min(maxQty, Math.max(1, Number(e.target.value) || 1)))}
            className="field mt-1"
          />
        </label>
        <label className="mt-3 block text-xs font-bold text-slate-500">
          Alasan
          <select value={reason} onChange={(e) => setReason(e.target.value)} className="field mt-1">
            {returnReasons.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <p className="mt-4 rounded-lg bg-[#F4F6FA] p-3 text-xs text-slate-600">
          Pengembalian dana <strong>{formatPrice(Math.round(unit * qty))}</strong> akan mengurangi
          omzet cabang dan laporan keuangan.{" "}
          {RESALEABLE_REASONS.includes(reason)
            ? `Barang layak jual, ${qty} unit kembali ke stok.`
            : "Barang rusak, tidak kembali ke stok jual."}
        </p>
        <div className="mt-5 flex gap-2">
          <Button type="submit">Proses Retur</Button>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
        </div>
      </form>
    </div>
  );
}

const statusBadge: Record<string, string> = {
  Diproses: "bg-slate-100 text-slate-600",
  "Dalam Pengiriman": "bg-blue-50 text-blue-700",
  "Siap Diambil": "bg-amber-50 text-amber-700",
  Selesai: "bg-emerald-50 text-emerald-700",
  Dibatalkan: "bg-red-50 text-red-700",
};

function ShipmentCard({
  order,
  update,
  ledger,
  db,
  say,
}: {
  order: Order;
  update: (id: string, patch: Partial<Order>) => void;
  ledger: Ledger;
  db: SalesDb | null;
  say: (msg: string) => void;
}) {
  const [courier, setCourier] = useState(order.courier || couriers[0]);
  const [resi, setResi] = useState(order.trackingNumber || "");
  const [dlg, setDlg] = useState<Order["items"][number] | null>(null);
  const ship = order.delivery === "Kirim ke alamat";
  const now = () => new Date().toISOString();
  return (
    <article className="rounded-2xl border border-slate-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold tracking-wider text-[#FF7A1A]">{order.id}</p>
          <p className="mt-1 text-sm font-bold text-[#12285C]">{order.customer || "Pembeli"}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {order.branch || "Jakarta"} • {order.delivery} • {order.payment} •{" "}
            {new Date(order.createdAt).toLocaleDateString("id-ID")}
          </p>
          {order.destCity && (
            <p className="mt-0.5 text-xs text-slate-500">
              Kirim {order.branch} → {order.destCity}, {order.destProvince} • {order.shippingCode}{" "}
              {formatPrice(order.shippingFee ?? 0)}
            </p>
          )}
        </div>
        <span
          className={`rounded-full px-3 py-1 text-[11px] font-bold ${statusBadge[order.status]}`}
        >
          {order.status}
        </span>
      </div>
      <ul className="mt-3 space-y-1 text-xs text-slate-600">
        {order.items.map((i) => {
          const done = ledger.returnedQty[`${order.id}|${i.productId}`] || 0;
          const left = i.qty - done;
          return (
            <li key={i.productId} className="flex items-center justify-between gap-2">
              <span>
                {i.qty} x {i.name}
                {done > 0 && <em className="ml-1 text-[#FF7A1A]">(diretur {done})</em>}
              </span>
              {order.status === "Selesai" && left > 0 && (
                <button
                  onClick={() => setDlg(i)}
                  className="min-h-9 shrink-0 px-2 text-[11px] font-bold text-[#FF7A1A]"
                >
                  Retur
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {order.trackingNumber && (
        <p className="mt-3 text-xs text-slate-500">
          Kurir {order.courier} • resi <strong>{order.trackingNumber}</strong>
        </p>
      )}

      {order.status === "Diproses" && ship && (
        <form
          className="mt-4 grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            update(order.id, {
              status: "Dalam Pengiriman",
              courier,
              trackingNumber: resi.trim(),
              shippedAt: now(),
            });
          }}
        >
          <select
            value={courier}
            onChange={(e) => setCourier(e.target.value)}
            className="field"
            aria-label="Kurir"
          >
            {couriers.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input
            value={resi}
            onChange={(e) => setResi(e.target.value)}
            className="field"
            placeholder="Nomor resi"
            required
            aria-label="Nomor resi"
          />
          <Button type="submit">
            <Truck size={16} /> Kirim
          </Button>
        </form>
      )}
      {order.status === "Diproses" && !ship && (
        <Button className="mt-4" onClick={() => update(order.id, { status: "Siap Diambil" })}>
          Tandai Siap Diambil
        </Button>
      )}
      {order.status === "Dalam Pengiriman" && (
        <Button
          className="mt-4"
          onClick={() => update(order.id, { status: "Selesai", completedAt: now() })}
        >
          Tandai Terkirim
        </Button>
      )}
      {order.status === "Siap Diambil" && (
        <Button
          className="mt-4"
          onClick={() => update(order.id, { status: "Selesai", completedAt: now() })}
        >
          Tandai Sudah Diambil
        </Button>
      )}
      {order.status === "Selesai" && (
        <p className="mt-4 flex items-center gap-2 text-xs font-bold text-emerald-600">
          <Check size={14} /> Selesai — pembeli kini dapat memberi rating
        </p>
      )}
      {dlg && (
        <ReturnDialog
          title={`${order.id} • ${dlg.name}`}
          maxQty={dlg.qty - (ledger.returnedQty[`${order.id}|${dlg.productId}`] || 0)}
          unit={dlg.price}
          onClose={() => setDlg(null)}
          onConfirm={(qty, reason) => {
            const cost = db?.skus[dlg.productId]?.[2] ?? dlg.price * 0.85;
            ledger.addReturn({
              ref: order.id,
              source: "online",
              branch: order.branch || "Jakarta",
              sku: dlg.productId,
              name: dlg.name,
              qty,
              omzet: dlg.price * qty,
              hpp: Math.round(cost * qty),
              reason,
            });
            say(
              `Retur ${qty} unit diproses: omzet ${order.branch || "Jakarta"} berkurang ${formatPrice(dlg.price * qty)}.`,
            );
            setDlg(null);
          }}
        />
      )}
    </article>
  );
}

function TxShipping({
  db,
  ledger,
  say,
}: {
  db: SalesDb;
  ledger: Ledger;
  say: (msg: string) => void;
}) {
  const [branch, setBranch] = useState("Semua");
  const [status, setStatus] = useState("Semua");
  const [month, setMonth] = useState("Semua");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [dlg, setDlg] = useState<Tx | null>(null);
  const PAGE = 25;
  const [delivery, setDelivery] = useState("Kirim ke alamat");
  useEffect(() => setPage(0), [branch, status, month, q, delivery]);
  const meta = useMemo(() => db.rows.map((t) => ({ t, ...txMeta(t, db) })).reverse(), [db]);
  const eff = (m: (typeof meta)[number]): TxStatus => ledger.overrides[m.t.trx] ?? m.status;
  const scoped = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return meta.filter(
      (m) =>
        (branch === "Semua" || m.t.branch === branch) &&
        (delivery === "Semua" || m.delivery === delivery) &&
        (month === "Semua" || serialToDate(m.t.serial).getUTCMonth() === Number(month)) &&
        (!needle ||
          m.t.trx.toLowerCase().includes(needle) ||
          (db.skus[m.t.sku]?.[0] || "").toLowerCase().includes(needle)),
    );
  }, [meta, branch, month, q, db, delivery]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    scoped.forEach((m) => (c[eff(m)] = (c[eff(m)] || 0) + 1));
    return c;
  }, [scoped, ledger.overrides]);
  const filtered = scoped.filter((m) => status === "Semua" || eff(m) === status);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const view = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const branchNames = [...new Set(db.rows.map((r) => r.branch))].sort();
  const fmtDate = (serial: number) =>
    serialToDate(serial).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-500">
        Sesuai database: transaksi yang punya order layanan pengiriman (L-01 dalam kota, L-02 luar
        kota, L-03 antar pulau) di sheet “Transaksi Layanan” dianggap dikirim, statusnya mengikuti
        sheet tersebut. Transaksi lain dibawa langsung dari toko.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["Diproses", "Dalam Pengiriman", "Selesai", "Dibatalkan"] as const).map((s) => (
          <AdminStat
            key={s}
            label={s === "Diproses" ? "Dijadwalkan" : s}
            value={(counts[s] || 0).toLocaleString("id-ID")}
          />
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <select
          value={delivery}
          onChange={(e) => setDelivery(e.target.value)}
          className="field"
          aria-label="Penerimaan"
        >
          <option value="Kirim ke alamat">Dikirim</option>
          <option value="Ambil di toko">Bawa langsung</option>
          <option value="Semua">Semua transaksi</option>
        </select>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="field"
          placeholder="Cari no. transaksi / produk"
          aria-label="Cari transaksi"
        />
        <select
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
          className="field"
          aria-label="Cabang"
        >
          <option value="Semua">Semua cabang</option>
          {branchNames.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="field"
          aria-label="Bulan"
        >
          <option value="Semua">Semua bulan</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="field"
          aria-label="Status"
        >
          {["Semua", "Diproses", "Dalam Pengiriman", "Selesai", "Dibatalkan"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-[#F4F6FA] text-xs text-slate-500">
              <tr>
                <th className="p-3">Transaksi</th>
                <th className="p-3">Produk</th>
                <th className="p-3">Cabang</th>
                <th className="p-3">Penerimaan</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {view.map((m) => {
                const st = eff(m);
                const ship = m.delivery === "Kirim ke alamat";
                const returned = ledger.returnedQty[`${m.t.trx}|${m.t.sku}`] || 0;
                const left = m.t.qty - returned;
                return (
                  <tr key={m.t.trx} className="border-t border-slate-100">
                    <td className="p-3">
                      <strong className="block text-[#12285C]">{m.t.trx}</strong>
                      <span className="text-xs text-slate-400">{fmtDate(m.t.serial)}</span>
                    </td>
                    <td className="max-w-[240px] p-3">
                      <span className="block truncate">{db.skus[m.t.sku]?.[0] || m.t.sku}</span>
                      <span className="text-xs text-slate-400">
                        {m.t.qty} unit
                        {returned > 0 && (
                          <em className="ml-1 text-[#FF7A1A]">• diretur {returned}</em>
                        )}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500">{m.t.branch}</td>
                    <td className="p-3 text-xs text-slate-500">
                      {m.ship ? (
                        <>
                          <span className="block font-semibold text-slate-600">
                            {tariffs.find((t) => t.code === m.ship!.code)?.name ?? m.ship.code}
                          </span>
                          {m.ship.order} • {formatPrice(m.ship.fee)} • {m.ship.courier}
                        </>
                      ) : (
                        "Bawa langsung"
                      )}
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusBadge[st]}`}
                      >
                        {st}
                      </span>
                    </td>
                    <td className="p-3 text-right font-bold">{formatPrice(m.t.omzet)}</td>
                    <td className="p-3 text-right">
                      {st === "Diproses" && (
                        <Button
                          variant="outline"
                          className="min-h-9 px-3 text-xs"
                          onClick={() =>
                            ledger.setTxStatus(m.t.trx, ship ? "Dalam Pengiriman" : "Siap Diambil")
                          }
                        >
                          {ship ? "Kirim" : "Siap diambil"}
                        </Button>
                      )}
                      {(st === "Dalam Pengiriman" || st === "Siap Diambil") && (
                        <Button
                          variant="outline"
                          className="min-h-9 px-3 text-xs"
                          onClick={() => ledger.setTxStatus(m.t.trx, "Selesai")}
                        >
                          {ship ? "Terkirim" : "Sudah diambil"}
                        </Button>
                      )}
                      {st === "Selesai" &&
                        (left > 0 ? (
                          <Button
                            variant="ghost"
                            className="min-h-9 px-3 text-xs text-[#FF7A1A]"
                            onClick={() => setDlg(m.t)}
                          >
                            Retur
                          </Button>
                        ) : (
                          <span className="text-xs font-bold text-slate-400">Diretur</span>
                        ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {view.length === 0 && <p className="p-6 text-sm text-slate-500">Tidak ada transaksi.</p>}
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          {filtered.length.toLocaleString("id-ID")} transaksi • halaman {page + 1} dari {pages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="min-h-10 px-4 text-xs"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Sebelumnya
          </Button>
          <Button
            variant="outline"
            className="min-h-10 px-4 text-xs"
            disabled={page >= pages - 1}
            onClick={() => setPage(page + 1)}
          >
            Berikutnya
          </Button>
        </div>
      </div>
      {dlg && (
        <ReturnDialog
          title={`${dlg.trx} • ${db.skus[dlg.sku]?.[0] || dlg.sku}`}
          maxQty={dlg.qty - (ledger.returnedQty[`${dlg.trx}|${dlg.sku}`] || 0)}
          unit={dlg.omzet / dlg.qty}
          onClose={() => setDlg(null)}
          onConfirm={(qty, reason) => {
            ledger.addReturn({
              ref: dlg.trx,
              source: "toko",
              branch: dlg.branch,
              sku: dlg.sku,
              name: db.skus[dlg.sku]?.[0] || dlg.sku,
              qty,
              omzet: Math.round((dlg.omzet / dlg.qty) * qty),
              hpp: Math.round((dlg.hpp / dlg.qty) * qty),
              reason,
            });
            say(`Retur ${qty} unit dari ${dlg.trx} diproses: omzet ${dlg.branch} berkurang.`);
            setDlg(null);
          }}
        />
      )}
    </div>
  );
}

function AdminShipping({
  orders,
  update,
  db,
  dbError,
  ledger,
  say,
}: {
  orders: Order[];
  update: (id: string, patch: Partial<Order>) => void;
  db: SalesDb | null;
  dbError: boolean;
  ledger: Ledger;
  say: (msg: string) => void;
}) {
  const [source, setSource] = useState("Transaksi Toko 2027");
  const [type, setType] = useState("Semua");
  const [status, setStatus] = useState("Semua");
  const count = (s: string) => orders.filter((o) => o.status === s).length;
  const shown = orders.filter(
    (o) => (type === "Semua" || o.delivery === type) && (status === "Semua" || o.status === status),
  );
  return (
    <div className="space-y-6">
      <div className="flex gap-2" role="tablist">
        {["Transaksi Toko 2027", "Pesanan Online"].map((x) => (
          <button
            key={x}
            role="tab"
            aria-selected={source === x}
            onClick={() => setSource(x)}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${source === x ? "bg-[#FF7A1A] text-white" : "bg-[#F4F6FA] text-slate-600"}`}
          >
            {x}
            {x === "Pesanan Online" && ` (${orders.length})`}
          </button>
        ))}
      </div>
      {source === "Transaksi Toko 2027" ? (
        db ? (
          <TxShipping db={db} ledger={ledger} say={say} />
        ) : (
          <LoadingBlock error={dbError} />
        )
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <AdminStat label="Perlu diproses" value={String(count("Diproses"))} />
            <AdminStat label="Dalam pengiriman" value={String(count("Dalam Pengiriman"))} />
            <AdminStat label="Siap diambil" value={String(count("Siap Diambil"))} />
            <AdminStat label="Selesai" value={String(count("Selesai"))} />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="field sm:w-56"
              aria-label="Jenis penerimaan"
            >
              {["Semua", "Kirim ke alamat", "Ambil di toko"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="field sm:w-56"
              aria-label="Status"
            >
              {["Semua", "Diproses", "Dalam Pengiriman", "Siap Diambil", "Selesai"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {shown.length === 0 ? (
            <EmptyState
              title="Tidak ada pengiriman"
              text="Pesanan baru dari checkout akan muncul di sini."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {shown.map((o) => (
                <ShipmentCard
                  key={o.id}
                  order={o}
                  update={update}
                  ledger={ledger}
                  db={db}
                  say={say}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function AdminReturns({ ledger, branch }: { ledger: Ledger; branch?: string }) {
  const list = ledger.returns
    .filter((r) => !branch || r.branch === branch)
    .sort((a, b) => b.date.localeCompare(a.date));
  const counted = list.filter(isCountedReturn);
  const total = counted.reduce((sum, r) => sum + r.omzet, 0);
  const hpp = counted.reduce((sum, r) => sum + r.hpp, 0);
  return (
    <div className="space-y-6">
      <p className="text-xs text-slate-500">
        Retur dari database diambil dari sheet “Keluhan &amp; Klaim Garansi” dengan penanganan
        Refund / Retur (1 unit per klaim). Hanya klaim berstatus Selesai yang mengurangi omzet dan
        HPP.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Klaim retur" value={String(list.length)} />
        <AdminStat
          label="Selesai / masih proses"
          value={`${counted.length} / ${list.length - counted.length}`}
        />
        <AdminStat label="Omzet berkurang" value={formatPrice(total)} />
        <AdminStat label="HPP berkurang (barang kembali)" value={formatPrice(hpp)} />
      </div>
      {list.length === 0 ? (
        <EmptyState
          title="Belum ada retur"
          text="Proses retur dari tab Pengiriman pada transaksi berstatus Selesai."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-[#F4F6FA] text-xs text-slate-500">
                <tr>
                  <th className="p-3">Tanggal</th>
                  <th className="p-3">Referensi</th>
                  <th className="p-3">Cabang</th>
                  <th className="p-3">Produk</th>
                  <th className="p-3 text-right">Nilai</th>
                  <th className="p-3">Keluhan</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100">
                    <td className="p-3 text-xs text-slate-500">
                      {new Date(r.date).toLocaleDateString("id-ID")}
                    </td>
                    <td className="p-3">
                      <strong className="block text-[#12285C]">{r.ref}</strong>
                      <span className="text-xs text-slate-400">
                        {r.source === "excel"
                          ? `Database • ${r.id}`
                          : r.source === "toko"
                            ? "Toko (web)"
                            : "Online"}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500">{r.branch}</td>
                    <td className="max-w-[220px] p-3">
                      <span className="block truncate">{r.name}</span>
                      <span className="text-xs text-slate-400">{r.qty} unit</span>
                    </td>
                    <td className="p-3 text-right font-bold">{formatPrice(r.omzet)}</td>
                    <td className="max-w-[200px] p-3 text-xs text-slate-500">{r.reason}</td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${isCountedReturn(r) ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                      >
                        {r.status ?? "Selesai"}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      {r.source !== "excel" && (
                        <button
                          onClick={() => ledger.removeReturn(r.id)}
                          className="min-h-9 px-2 text-xs font-bold text-[#FF7A1A]"
                        >
                          Batalkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminFinance({ report }: { report: Report | null }) {
  const [scope, setScope] = useState("Semua");
  const [period, setPeriod] = useState("Setahun");
  if (!report) return <LoadingBlock />;
  const monthsSel = period === "Setahun" ? MONTHS.map((_, i) => i) : [Number(period)];
  const branchesSel = scope === "Semua" ? report.branches : [scope];
  const p = pnl(report, branchesSel, monthsSel);
  const title = scope === "Semua" ? "Rekapitulasi Seluruh Cabang" : `Cabang ${scope}`;
  const periodLabel = period === "Setahun" ? "Tahun 2027" : `${MONTHS[Number(period)]}`;
  const pct = (v: number) => `${(v * 100).toFixed(1).replace(".", ",")}%`;
  const neg = (v: number) => (v < 0 ? "text-red-600" : "");
  const statement: Array<[string, number, boolean?]> = [
    ["Penjualan toko", p.baseGross],
    ["Penjualan online", p.onlineGross],
    ["Total omzet kotor", p.gross, true],
    ["Retur penjualan", -p.returns],
    ["Omzet bersih (termasuk PPN)", p.net, true],
    ["Pendapatan jasa purna jual", p.svc],
    ["PPN keluaran (12% x DPP nilai lain)", -p.ppn],
    ["Penjualan bersih tanpa PPN (DPP)", p.dpp, true],
    ["Harga pokok penjualan (HPP)", -p.hpp],
    ["Laba kotor", p.grossProfit, true],
    ["Gaji & tunjangan", -p.opex.gaji],
    ["Sewa", -p.opex.sewa],
    ["Listrik & air", -p.opex.listrik],
    ["Marketing & promosi", -p.opex.marketing],
    ["Logistik & pengiriman", -p.opex.logistik],
    ["Lain-lain", -p.opex.lain],
    ["Total biaya operasional", -p.opex.total, true],
    ["Laba operasional", p.operatingProfit, true],
  ];
  const monthRows = MONTHS.map((m, i) => ({ m, ...pnl(report, branchesSel, [i]) }));
  const branchRows =
    scope === "Semua"
      ? report.branches
          .map((b) => ({ b, ...pnl(report, [b], monthsSel) }))
          .sort((x, y) => y.dpp - x.dpp)
      : [];
  const exportCsv = () =>
    downloadCsv(`laporan-keuangan-${scope === "Semua" ? "rekap" : scope}-${periodLabel}.csv`, [
      [title, periodLabel],
      ["Pos", "Nilai (Rp)"],
      ...statement.map(([l, v]) => [l, Math.round(v)]),
      [],
      ["Bulan", "Penjualan (DPP)", "HPP", "Laba kotor", "Biaya operasional", "Laba operasional"],
      ...monthRows.map((r) =>
        [
          r.m,
          r.dpp,
          Math.round(r.hpp),
          Math.round(r.grossProfit),
          r.opex.total,
          Math.round(r.operatingProfit),
        ].map((c) => (typeof c === "number" ? Math.round(c) : c)),
      ),
      ...(branchRows.length
        ? [
            [],
            [
              "Cabang",
              "Penjualan (DPP)",
              "Retur",
              "Laba kotor",
              "Biaya operasional",
              "Laba operasional",
            ],
            ...branchRows.map((r) => [
              r.b,
              r.dpp,
              r.returns,
              Math.round(r.grossProfit),
              r.opex.total,
              Math.round(r.operatingProfit),
            ]),
          ]
        : []),
    ]);
  const th = "p-3 text-right";
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#12285C]">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">
            Laporan laba rugi • {periodLabel} • termasuk pesanan online & retur
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="field min-h-11 w-auto text-xs"
            aria-label="Cabang"
          >
            <option value="Semua">Rekap semua cabang</option>
            {report.branches.map((b) => (
              <option key={b} value={b}>
                Cabang {b}
              </option>
            ))}
          </select>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="field min-h-11 w-auto text-xs"
            aria-label="Periode"
          >
            <option value="Setahun">Setahun 2027</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={exportCsv} className="text-xs">
            Unduh CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat
          label="Penjualan (tanpa PPN)"
          value={rpShort(p.dpp)}
          hint={`Retur ${rpShort(p.returns)}`}
        />
        <AdminStat
          label="Laba kotor"
          value={rpShort(p.grossProfit)}
          hint={`Margin ${pct(p.grossMargin)}`}
        />
        <AdminStat label="Biaya operasional" value={rpShort(p.opex.total)} />
        <AdminStat
          label="Laba operasional"
          value={rpShort(p.operatingProfit)}
          hint={`Margin ${pct(p.operatingMargin)}`}
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200">
        <h3 className="p-5 font-heading font-bold text-[#12285C]">Laporan Laba Rugi</h3>
        <table className="w-full text-sm">
          <tbody>
            {statement.map(([label, value, bold]) => (
              <tr
                key={label}
                className={`border-t border-slate-100 ${bold ? "bg-[#F4F6FA] font-bold" : ""}`}
              >
                <td className={`p-3 ${bold ? "" : "pl-6 text-slate-600"}`}>{label}</td>
                <td className={`p-3 text-right tabular-nums ${neg(value)}`}>
                  {formatPrice(Math.round(value))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200">
        <h3 className="p-5 font-heading font-bold text-[#12285C]">Rekap Bulanan</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-[#F4F6FA] text-xs text-slate-500">
              <tr>
                <th className="p-3">Bulan</th>
                <th className={th}>Penjualan (DPP)</th>
                <th className={th}>HPP</th>
                <th className={th}>Laba kotor</th>
                <th className={th}>Biaya ops.</th>
                <th className={th}>Laba operasional</th>
              </tr>
            </thead>
            <tbody>
              {monthRows.map((r) => (
                <tr
                  key={r.m}
                  className={`border-t border-slate-100 ${period !== "Setahun" && MONTHS[Number(period)] !== r.m ? "opacity-40" : ""}`}
                >
                  <td className="p-3 font-semibold">{r.m}</td>
                  <td className="p-3 text-right tabular-nums">{formatPrice(r.dpp)}</td>
                  <td className="p-3 text-right tabular-nums text-slate-500">
                    {formatPrice(Math.round(r.hpp))}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {formatPrice(Math.round(r.grossProfit))}
                  </td>
                  <td className="p-3 text-right tabular-nums text-slate-500">
                    {formatPrice(r.opex.total)}
                  </td>
                  <td className={`p-3 text-right font-bold tabular-nums ${neg(r.operatingProfit)}`}>
                    {formatPrice(Math.round(r.operatingProfit))}
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-slate-200 bg-[#F4F6FA] font-bold">
                <td className="p-3">Total {period === "Setahun" ? "tahun" : periodLabel}</td>
                <td className="p-3 text-right tabular-nums">{formatPrice(p.dpp)}</td>
                <td className="p-3 text-right tabular-nums">{formatPrice(Math.round(p.hpp))}</td>
                <td className="p-3 text-right tabular-nums">
                  {formatPrice(Math.round(p.grossProfit))}
                </td>
                <td className="p-3 text-right tabular-nums">{formatPrice(p.opex.total)}</td>
                <td className={`p-3 text-right tabular-nums ${neg(p.operatingProfit)}`}>
                  {formatPrice(Math.round(p.operatingProfit))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {scope === "Semua" && (
        <section className="overflow-hidden rounded-2xl border border-slate-200">
          <h3 className="p-5 font-heading font-bold text-[#12285C]">
            Perbandingan Tiap Cabang{" "}
            <span className="text-xs font-normal text-slate-400">
              (klik nama untuk membuka laporan cabang)
            </span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-[#F4F6FA] text-xs text-slate-500">
                <tr>
                  <th className="p-3">Cabang</th>
                  <th className={th}>Penjualan (DPP)</th>
                  <th className={th}>Retur</th>
                  <th className={th}>Laba kotor</th>
                  <th className={th}>Biaya ops.</th>
                  <th className={th}>Laba operasional</th>
                  <th className={th}>Margin</th>
                </tr>
              </thead>
              <tbody>
                {branchRows.map((r) => (
                  <tr key={r.b} className="border-t border-slate-100">
                    <td className="p-3">
                      <button
                        onClick={() => setScope(r.b)}
                        className="min-h-9 font-bold text-[#12285C] hover:text-[#FF7A1A]"
                      >
                        {r.b}
                      </button>
                    </td>
                    <td className="p-3 text-right tabular-nums">{formatPrice(r.dpp)}</td>
                    <td className="p-3 text-right tabular-nums text-slate-500">
                      {formatPrice(r.returns)}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {formatPrice(Math.round(r.grossProfit))}
                    </td>
                    <td className="p-3 text-right tabular-nums text-slate-500">
                      {formatPrice(r.opex.total)}
                    </td>
                    <td
                      className={`p-3 text-right font-bold tabular-nums ${neg(r.operatingProfit)}`}
                    >
                      {formatPrice(Math.round(r.operatingProfit))}
                    </td>
                    <td className={`p-3 text-right tabular-nums ${neg(r.operatingMargin)}`}>
                      {pct(r.operatingMargin)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-slate-200 bg-[#F4F6FA] font-bold">
                  <td className="p-3">Total seluruh cabang</td>
                  <td className="p-3 text-right tabular-nums">{formatPrice(p.dpp)}</td>
                  <td className="p-3 text-right tabular-nums">{formatPrice(p.returns)}</td>
                  <td className="p-3 text-right tabular-nums">
                    {formatPrice(Math.round(p.grossProfit))}
                  </td>
                  <td className="p-3 text-right tabular-nums">{formatPrice(p.opex.total)}</td>
                  <td className={`p-3 text-right tabular-nums ${neg(p.operatingProfit)}`}>
                    {formatPrice(Math.round(p.operatingProfit))}
                  </td>
                  <td className="p-3 text-right tabular-nums">{pct(p.operatingMargin)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

type AdminRole = "direktur" | "kacab" | "staff" | "kasir" | "gudang";
type AdminSession = {
  role: AdminRole;
  branch?: string;
  /** peran kasir: id pegawai yang login, laporan dikunci ke orang ini */
  kasirId?: string;
  /** nama yang ditampilkan di kepala dasbor */
  nama?: string;
};

const ROLE_LABEL: Record<AdminRole, string> = {
  direktur: "Direktur",
  kacab: "Kepala Cabang",
  staff: "Staff Cabang",
  kasir: "Kasir",
  gudang: "Staf Gudang",
};
/** Tab yang boleh dibuka tiap peran. */
const ROLE_TABS: Record<AdminRole, string[]> = {
  direktur: [
    "Dasbor Direksi",
    "Data Penjualan",
    "Review Barang",
    "Pengiriman",
    "Retur",
    "Stok",
    "Produk",
    "Pelanggan",
    "Faktur",
    "Laporan Keuangan",
    "Rencana vs Realisasi",
    "Barang Mati",
    "KPI Toko",
    "Evaluasi Kasir",
    "Beli Ulang",
    "Gudang & Rak",
    "Umur Stok",
    "Tutup Kas",
    "Rekonsiliasi",
  ],
  kacab: [
    "Dasbor Cabang",
    "Data Penjualan",
    "Review Barang",
    "Pengiriman",
    "Retur",
    "Stok",
    "Produk",
    "Pelanggan",
    "Faktur",
    "Laporan Keuangan",
    "Evaluasi Kasir",
    "Beli Ulang",
    "Gudang & Rak",
    "Umur Stok",
    "Tutup Kas",
  ],
  staff: ["Data Penjualan", "Retur", "Review Barang", "Stok"],
  kasir: ["Tutup Kas"],
  gudang: ["Gudang & Rak", "Umur Stok", "Stok"],
};

/**
 * Kode akses demo: admin123 (Direktur), lalu KACAB / STAFF / GUDANG +
 * NAMACABANG (contoh KACABSIDOARJO). Kasir memakai kode pribadi
 * KASIR + KOTA + nomor urut, misal KASIRSIDOARJO1, dari src/generated/cashiers.json,
 * supaya tutup kas terkunci ke kasir yang login (Revisi 1).
 * Hanya untuk prototipe: kode tertulis di kode sumber, ganti dengan login server.
 */
function resolveAdmin(code: string): AdminSession | null {
  const c = code.trim().toUpperCase().replace(/\s+/g, "");
  if (code.trim() === ADMIN_PIN) return { role: "direktur" };
  const kasir = (
    cashierCodes as Array<{ code: string; id: string; nama: string; cabang: string }>
  ).find((k) => k.code === c);
  if (kasir) return { role: "kasir", branch: kasir.cabang, kasirId: kasir.id, nama: kasir.nama };
  const m = c.match(/^(KACAB|STAFF|GUDANG)(.+)$/);
  if (!m) return null;
  const b = branches.find((x) => x.branch.toUpperCase().replace(/\s+/g, "") === m[2]);
  const role = { KACAB: "kacab", STAFF: "staff", GUDANG: "gudang" }[m[1]] as AdminRole;
  return b ? { role, branch: b.branch } : null;
}
function readAdminSession(): AdminSession | null {
  try {
    const v = JSON.parse(sessionStorage.getItem("hartini.admin") || "null");
    return v && ROLE_TABS[v.role as AdminRole] ? v : null;
  } catch {
    return null;
  }
}

function AdminLoginForm({ onSuccess }: { onSuccess: (s: AdminSession) => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const current = readAdminSession();
  if (current)
    return (
      <div className="max-w-sm rounded-2xl border border-slate-200 p-6">
        <h2 className="font-heading text-lg font-bold text-[#12285C]">Anda sudah masuk</h2>
        <p className="mt-2 text-sm text-slate-500">
          Sebagai {ROLE_LABEL[current.role]}
          {current.branch ? ` cabang ${current.branch}` : ""}.
        </p>
        <Button className="mt-4 w-full" onClick={() => onSuccess(current)}>
          Buka Dasbor Admin
        </Button>
      </div>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const s = resolveAdmin(pin);
        if (!s) return setError(true);
        sessionStorage.setItem("hartini.admin", JSON.stringify(s));
        onSuccess(s);
      }}
      className="max-w-sm rounded-2xl border border-slate-200 p-6"
    >
      <h2 className="font-heading text-lg font-bold text-[#12285C]">Masuk Admin</h2>
      <p className="mt-2 text-sm text-slate-500">Masukkan kode akses dari kantor pusat.</p>
      <input
        id="admin-pin"
        type="password"
        value={pin}
        onChange={(e) => {
          setPin(e.target.value);
          setError(false);
        }}
        className="field mt-4"
        placeholder="Kode akses"
        aria-label="Kode akses"
        autoFocus
      />
      {error && (
        <p role="alert" className="mt-2 text-xs font-bold text-red-500">
          Kode akses salah. Periksa penulisan nama cabang.
        </p>
      )}
      <Button type="submit" className="mt-4 w-full">
        Masuk
      </Button>
    </form>
  );
}

function AdminPage({
  orders: allOrders,
  reviews,
  updateOrder,
  updateReview,
  addDemo,
}: {
  orders: Order[];
  reviews: Review[];
  updateOrder: (id: string, patch: Partial<Order>) => void;
  updateReview: (id: string, patch: Partial<Review>) => void;
  addDemo: () => void;
}) {
  const [session, setSession] = useState<AdminSession | null>(readAdminSession);
  const [tab, setTab] = useState("");
  const [notice, setNotice] = useState("");
  const { db: fullDb, error: dbError } = useSalesDb();
  const plan = usePlan();
  const ops = useOps();
  const branch = session?.branch;
  // Kepala cabang & staff hanya menerima data cabangnya sendiri.
  const db = useMemo(() => (fullDb && branch ? scopeDb(fullDb, branch) : fullDb), [fullDb, branch]);
  const orders = useMemo(
    () => (branch ? allOrders.filter((o) => o.branch === branch) : allOrders),
    [allOrders, branch],
  );
  const ledger = useLedgerStore(db?.returns);
  const returns = useMemo(
    () => (branch ? ledger.returns.filter((r) => r.branch === branch) : ledger.returns),
    [ledger.returns, branch],
  );
  const report = useMemo(
    () => (db ? buildReport(db, orders, returns) : null),
    [db, orders, returns],
  );
  const say = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 4000);
  };
  if (!session)
    return (
      <AccountPage
        orders={allOrders}
        initialMode="admin"
        onAdminLogin={(s) => {
          setSession(s);
          setTab(ROLE_TABS[s.role][0]);
        }}
      />
    );
  const tabs = ROLE_TABS[session.role];
  const active = tabs.includes(tab) ? tab : tabs[0];
  const head = branch ? branches.find((b) => b.branch === branch)?.head : undefined;
  const loading = dbError ? <LoadingBlock error /> : <LoadingBlock />;
  return (
    <main>
      <PageHero
        title={session.role === "direktur" ? "Dasbor Admin" : `Admin Cabang ${branch}`}
        text={
          session.role === "direktur"
            ? "Seluruh informasi 20 cabang: penjualan, ulasan, pengiriman, retur, stok, pelanggan, keuangan, dan rekonsiliasi."
            : session.role === "kacab"
              ? `Seluruh informasi Cabang ${branch}. Kepala cabang: ${head ?? "-"}.`
              : `Data penjualan, retur, ulasan, dan stok untuk Cabang ${branch}.`
        }
      />
      <section className="section">
        <div className="container">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2 overflow-x-auto" role="tablist">
              {tabs.map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={active === t}
                  onClick={() => setTab(t)}
                  className={`shrink-0 rounded-xl px-5 py-3 text-sm font-bold ${active === t ? "bg-[#12285C] text-white" : "bg-[#F4F6FA] text-slate-600"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-[#F4F6FA] px-3 py-1.5 text-xs font-bold text-[#12285C]">
                {ROLE_LABEL[session.role]}
                {session.nama ? ` · ${session.nama}` : ""}
                {branch ? ` · ${branch}` : ""}
              </span>
              <Button
                variant="ghost"
                className="text-xs"
                onClick={() => {
                  sessionStorage.removeItem("hartini.admin");
                  setSession(null);
                }}
              >
                Keluar
              </Button>
            </div>
          </div>
          {notice && (
            <p
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700"
            >
              <Check size={14} /> {notice}
            </p>
          )}
          {(active === "Dasbor Direksi" || active === "Dasbor Cabang") &&
            (!db || !report ? (
              loading
            ) : (
              <AdminExecutive
                db={db}
                report={report}
                orders={orders}
                reviews={branch ? reviews.filter((r) => r.branch === branch) : reviews}
                returns={returns}
                lockBranch={branch}
                plan={plan}
              />
            ))}
          {active === "Tutup Kas" && (
            <ReportTutupKas ops={ops} branch={branch} kasirId={session.kasirId} />
          )}
          {active === "Gudang & Rak" && <ReportGudang ops={ops} db={db} branch={branch} />}
          {active === "Evaluasi Kasir" && <ReportEvaluasiKasir ops={ops} branch={branch} />}
          {active === "Beli Ulang" && <ReportBeliUlang ops={ops} db={db} branch={branch} />}
          {active === "Umur Stok" && <ReportAging ops={ops} branch={branch} />}
          {active === "Barang Mati" && <ReportBarangMati ops={ops} db={db} />}
          {active === "KPI Toko" && <ReportKpiToko ops={ops} db={db} report={report} plan={plan} />}
          {active === "Rencana vs Realisasi" &&
            (!db || !report ? loading : <AdminPlan db={db} report={report} plan={plan} />)}
          {active === "Data Penjualan" && (
            <AdminSales
              report={dbError ? null : report}
              orders={orders}
              onDemo={addDemo}
              scopeLabel={branch ? `Cabang ${branch}` : "Seluruh cabang"}
            />
          )}
          {active === "Review Barang" && (
            <AdminReviews reviews={reviews} update={updateReview} branch={branch} />
          )}
          {active === "Pengiriman" && (
            <AdminShipping
              orders={orders}
              update={updateOrder}
              db={db}
              dbError={dbError}
              ledger={ledger}
              say={say}
            />
          )}
          {active === "Retur" && <AdminReturns ledger={ledger} branch={branch} />}
          {active === "Stok" && <AdminStock branch={branch} role={session.role} />}
          {active === "Produk" && <AdminProducts canEdit={session.role === "direktur"} />}
          {active === "Pelanggan" && <AdminCustomers branch={branch} />}
          {active === "Faktur" && <AdminInvoices branch={branch} />}
          {active === "Laporan Keuangan" && (report ? <AdminFinance report={report} /> : loading)}
          {active === "Rekonsiliasi" && <AdminRecon />}
        </div>
      </section>
    </main>
  );
}

function SkeletonPage() {
  return (
    <div className="container py-10">
      <div className="skeleton h-14 rounded-2xl" />
      <div className="skeleton mt-5 h-[380px] rounded-[28px]" />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="skeleton h-48 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [pageData, setPageData] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [orders, setOrders] = useState<Order[]>(() => loadOrders());
  const { reviews, addReview, updateReview } = useReviews();
  const me = useCustomer();
  const stockMap = useStockMap(orders);
  useEffect(() => saveOrders(orders), [orders]);
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 650);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    globalNavigate = (next, data = "") => {
      setPage(next);
      setPageData(data);
      window.scrollTo({ top: 0, behavior: "smooth" });
      document.title = `${({ home: "Beranda", catalog: "Katalog Produk", detail: "Detail Produk", installment: "Simulator Cicilan", cart: "Keranjang", checkout: "Checkout", branches: "Lokasi Cabang", member: "Program Member", promo: "Promo", about: "Tentang Kami", career: "Karir", contact: "Kontak", faq: "FAQ", orders: "Pesanan Saya", account: "Akun Saya", admin: "Dasbor Admin" } as Record<Page, string>)[next]} | HARTINI ELECTRONIC`;
    };
    return () => {
      globalNavigate = null;
    };
  }, []);
  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  };
  const addToCart = (product: Product, add = 1) => {
    const inCart = cart.find((item) => item.product.id === product.id)?.qty ?? 0;
    const available = stockMap[product.id]?.stock ?? 0;
    if (inCart + add > available) {
      notify(
        available <= 0
          ? `${product.name} sedang habis.`
          : `Stok ${product.name} tinggal ${available} unit (di keranjang ${inCart}).`,
      );
      return;
    }
    setCart((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      return existing
        ? current.map((item) =>
            item.product.id === product.id ? { ...item, qty: item.qty + add } : item,
          )
        : [...current, { product, qty: add }];
    });
    notify(`${product.name} ditambahkan ke keranjang.`);
  };
  const placeOrder = (data: CheckoutData) => {
    const short = cart.find(({ product, qty }) => qty > (stockMap[product.id]?.stock ?? 0));
    if (short) {
      notify(`Stok ${short.product.name} tidak cukup. Kurangi jumlahnya di keranjang.`);
      go("cart");
      return;
    }
    const order: Order = {
      id: newOrderId(),
      createdAt: new Date().toISOString(),
      ...data,
      items: cart.map(({ product, qty }) => ({
        productId: product.id,
        name: product.name,
        brand: product.brand,
        price: netPrice(product),
        qty,
      })),
      total: cart.reduce((sum, i) => sum + netPrice(i.product) * i.qty, 0),
      status: "Diproses",
    };
    setOrders((current) => [order, ...current]);
    setCart([]);
    notify("Pesanan berhasil dibuat (mock). Pantau statusnya di Pesanan Saya.");
    go("orders");
  };
  const advanceOrder = (orderId: string) =>
    setOrders((current) =>
      current.map((o) => {
        const next = nextStatus(o);
        return o.id === orderId && next
          ? {
              ...o,
              status: next,
              completedAt: next === "Selesai" ? new Date().toISOString() : o.completedAt,
            }
          : o;
      }),
    );
  const submitReview = (order: Order, productId: string, rating: number, comment: string) => {
    if (order.status !== "Selesai") return;
    addReview({
      id: `${order.id}-${productId}`,
      orderId: order.id,
      productId,
      customer: order.customer,
      customerId: order.customerId,
      branch: order.branch,
      source: "web",
      rating,
      comment,
      createdAt: new Date().toISOString(),
    });
    notify("Terima kasih! Ulasan Anda sudah dikirim.");
  };
  const updateOrder = (id: string, patch: Partial<Order>) =>
    setOrders((current) => current.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const addDemo = () => {
    const names = ["Siti Rahma", "Budi Santoso", "Wayan Adi", "Maria Tamelan"];
    const statuses: Order["status"][] = ["Diproses", "Dalam Pengiriman", "Siap Diambil", "Selesai"];
    const demo: Order[] = statuses.map((status, i) => {
      const items = [
        products[(i * 5 + 1) % products.length],
        products[(i * 7 + 3) % products.length],
      ];
      const delivery: Order["delivery"] =
        status === "Siap Diambil" || i === 2 ? "Ambil di toko" : "Kirim ke alamat";
      return {
        id: `HTN-DEMO${Date.now().toString(36).toUpperCase()}${i}`,
        createdAt: new Date(Date.now() - i * 86400000).toISOString(),
        customer: names[i],
        branch: ["Jakarta", "Bandung", "Surabaya", "Medan"][i],
        delivery,
        payment: ["Transfer Bank", "QRIS", "Kartu Kredit", "Cicilan 0%"][i],
        items: items.map((p) => ({
          productId: p.id,
          name: p.name,
          brand: p.brand,
          price: p.price,
          qty: 1 + (i % 2),
        })),
        total: items.reduce((s, p) => s + p.price * (1 + (i % 2)), 0),
        status,
        ...(status === "Dalam Pengiriman"
          ? { courier: "JNE", trackingNumber: `JNE${100000 + i * 7919}` }
          : {}),
      };
    });
    setOrders((current) => [...demo, ...current]);
    notify("Data pesanan contoh ditambahkan.");
  };
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const pages: Record<Page, ReactNode> = {
    home: <HomePage addToCart={addToCart} />,
    catalog: <CatalogPage key={pageData} initial={pageData} addToCart={addToCart} />,
    detail: (
      <ProductDetailPage key={pageData} id={pageData} addToCart={addToCart} reviews={reviews} />
    ),
    installment: <InstallmentPage key={pageData} initialId={pageData} />,
    cart: (
      <CartPage
        cart={cart}
        changeQty={(id, qty) =>
          setCart((items) =>
            items.map((item) => (item.product.id === id ? { ...item, qty } : item)),
          )
        }
        remove={(id) => setCart((items) => items.filter((item) => item.product.id !== id))}
      />
    ),
    checkout: me ? (
      <CheckoutPage key={me.id} me={me} cart={cart} placeOrder={placeOrder} />
    ) : (
      <LoginRequired
        title="Checkout"
        text="Masuk dulu supaya pesanan tercatat di akun member Anda."
      />
    ),
    account: (
      <AccountPage
        key={pageData}
        orders={orders}
        initialMode={pageData === "admin" ? "admin" : "customer"}
      />
    ),
    branches: <BranchesPage />,
    member: <MemberPage />,
    promo: <PromoPage addToCart={addToCart} />,
    about: <AboutPage />,
    career: <CareerPage notify={notify} />,
    contact: <ContactPage notify={notify} />,
    faq: <FaqPage />,
    admin: (
      <AdminPage
        orders={orders}
        reviews={reviews}
        updateOrder={updateOrder}
        updateReview={updateReview}
        addDemo={addDemo}
      />
    ),
    orders: !me ? (
      <LoginRequired title="Pesanan Saya" text="Masuk untuk melihat pesanan Anda." />
    ) : (
      <OrdersPage
        orders={orders.filter((o) => o.customerId === me.id)}
        reviews={reviews}
        advance={advanceOrder}
        submitReview={submitReview}
      />
    ),
  };
  return (
    <StockContext.Provider value={stockMap}>
      <div className="min-h-screen bg-white text-slate-700 transition-colors">
        <Header cartCount={cartCount} />
        {loading ? <SkeletonPage /> : pages[page]}
        {!loading && <Footer />}
        <a
          href="https://wa.me/62315991276?text=Halo%20HARTINI%20ELECTRONIC"
          target="_blank"
          rel="noreferrer"
          className="fixed bottom-5 right-5 z-50 grid size-14 place-items-center rounded-full bg-[#12A564] text-white shadow-[0_10px_30px_rgba(18,165,100,.35)] transition hover:scale-105"
          aria-label="Hubungi via WhatsApp"
        >
          <MessageCircle size={26} />
        </a>
        {toast && (
          <div
            role="status"
            className="fixed bottom-24 left-1/2 z-[80] flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl bg-slate-950 px-5 py-4 text-sm font-semibold text-white shadow-2xl"
          >
            <span className="grid size-6 place-items-center rounded-full bg-emerald-500">
              <Check size={14} />
            </span>
            {toast}
          </div>
        )}
      </div>
    </StockContext.Provider>
  );
}
