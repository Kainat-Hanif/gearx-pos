"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  PackageCheck,
  Users,
  AlertTriangle,
  DollarSign,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Calculator,
} from "lucide-react";

//* CHANGES APPLIED HERE: Added backend API_URL and removed 100-item hardcoded defaultCostCatalog & localStorage data
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

type SoldItemEntry = {
  id?: number | string;
  product?: string;
  name?: string;
  cost?: number;
  price?: number;
  quantity?: number;
};

type StoredSale = {
  id?: string;
  customer?: string;
  customerName?: string;
  items?: SoldItemEntry[] | number;
  grandTotal?: number;
  total?: number;
  createdAt?: string;
  createdAtLabel?: string;
  billDate?: string;
  paymentMethod?: string;
};

type StoredExpense = {
  id?: number | string;
  title?: string;
  category?: string;
  amount?: number;
  date?: string;
  addedBy?: string;
};

type CostLookupEntry = {
  id?: number | string;
  name: string;
  cost: number;
  price: number;
  stock: number;
};

type KhataPaymentEntry = {
  id?: string;
  customerName: string;
  amount: number;
  date: string;
  invoice?: string;
};

function toLocalIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return toLocalIsoDate(dt);
}

function parseAnyDateToIso(rawDate: string | undefined, fallbackIso: string): string {
  if (!rawDate) return fallbackIso;
  const trimmed = String(rawDate).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return toLocalIsoDate(parsed);
  }
  const monthMap: Record<string, string> = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    may: "05",
    jun: "06",
    jul: "07",
    aug: "08",
    sep: "09",
    oct: "10",
    nov: "11",
    dec: "12",
  };
  const match = trimmed.match(/(\d{1,2})\s+([A-Za-z]{3})(?:\s+(\d{4}))?/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = monthMap[match[2].toLowerCase()] || "11";
    const year = match[3] || fallbackIso.slice(0, 4) || "2026";
    return `${year}-${month}-${day}`;
  }
  return fallbackIso;
}

function formatReadableDate(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function parseNumericAmount(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  const cleaned = String(val).replace(/[^0-9.-]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export default function DashboardPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  const [todayIso, setTodayIso] = useState<string>("");
  const [selectedProfitDate, setSelectedProfitDate] = useState<string>("");

  //* CHANGES APPLIED HERE: Initialized all dashboard metrics & lists from live MongoDB instead of hardcoded defaults
  const [loading, setLoading] = useState<boolean>(true);
  const [salesList, setSalesList] = useState<StoredSale[]>([]);
  const [expensesList, setExpensesList] = useState<StoredExpense[]>([]);
  const [khataPaymentsList, setKhataPaymentsList] = useState<KhataPaymentEntry[]>([]);
  const [costCatalog, setCostCatalog] = useState<CostLookupEntry[]>([]);
  const [totalStockUnits, setTotalStockUnits] = useState<number>(0);
  const [lowStockCount, setLowStockCount] = useState<number>(0);
  const [khataCustomerCount, setKhataCustomerCount] = useState<number>(0);

  //* CHANGES APPLIED HERE: Fetch live Sales, Expenses, Inventory Products, Customers, and Ledger entries from MongoDB
  const loadDashboardFromMongo = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("gearx_token");
      const authHeaders: HeadersInit = token
        ? { Authorization: `Bearer ${token}` }
        : {};

      const [salesRes, expensesRes, productsRes, customersRes, ledgerRes] = await Promise.all([
        fetch(`${API_URL}/sales`, { headers: authHeaders }),
        fetch(`${API_URL}/purchases/expenses`, { headers: authHeaders }),
        fetch(`${API_URL}/inventory/products`, { headers: authHeaders }),
        fetch(`${API_URL}/setup/customers`, { headers: authHeaders }),
        fetch(`${API_URL}/sales/ledger`, { headers: authHeaders }),
      ]);

      const [salesJson, expensesJson, productsJson, customersJson, ledgerJson] =
        await Promise.all([
          salesRes.json(),
          expensesRes.json(),
          productsRes.json(),
          customersRes.json(),
          ledgerRes.json(),
        ]);

      // 1. Map Sales from MongoDB
      if (salesJson.success && Array.isArray(salesJson.data)) {
        const mappedSales: StoredSale[] = salesJson.data.map((s: any, idx: number) => ({
          id: s.invoiceId || `INV-${String(s._id || idx).slice(-4).toUpperCase()}`,
          customer: s.customer?.name || s.customerName || "Walk-in Customer",
          customerName: s.customer?.name || s.customerName || "Walk-in Customer",
          items: Array.isArray(s.items)
            ? s.items.map((it: any) => ({
                id: it.product || it._id,
                product: it.product,
                name: it.name || "Spare Part",
                cost: Number(it.cost) || 0,
                price: Number(it.price) || 0,
                quantity: Number(it.quantity) || 1,
              }))
            : [],
          grandTotal: Number(s.grandTotal ?? s.totalAmount) || 0,
          total: Number(s.grandTotal ?? s.totalAmount) || 0,
          billDate: s.billDate,
          createdAt: s.createdAt,
          createdAtLabel:
            s.createdAtLabel ||
            (s.createdAt
              ? new Date(s.createdAt).toLocaleString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Recent"),
          paymentMethod: s.paymentMethod || "Cash",
        }));
        setSalesList(mappedSales);
      } else {
        setSalesList([]);
      }

      // 2. Map Shop Expenses from MongoDB
      if (expensesJson.success && Array.isArray(expensesJson.data)) {
        const mappedExpenses: StoredExpense[] = expensesJson.data.map((e: any) => ({
          id: e._id,
          title: e.title || e.description || "Expense",
          category: e.category || "General",
          amount: Number(e.amount) || 0,
          date:
            e.dateLabel ||
            (e.date
              ? new Date(e.date).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : ""),
          addedBy: e.addedBy || "Admin",
        }));
        setExpensesList(mappedExpenses);
      } else {
        setExpensesList([]);
      }

      // 3. Map Inventory Products (for live stock units, low-stock count, and unit costs)
      if (productsJson.success && Array.isArray(productsJson.data)) {
        const mappedProducts: CostLookupEntry[] = productsJson.data.map((p: any) => ({
          id: p._id,
          name: String(p.name || ""),
          cost: Number(p.cost ?? Math.round(Number(p.price || 0) * 0.78)) || 0,
          price: Number(p.price) || 0,
          stock: Number(p.stock) || 0,
        }));
        setCostCatalog(mappedProducts);
        setTotalStockUnits(mappedProducts.reduce((sum, item) => sum + item.stock, 0));
        setLowStockCount(mappedProducts.filter((item) => item.stock <= 5).length);
      } else {
        setCostCatalog([]);
        setTotalStockUnits(0);
        setLowStockCount(0);
      }

      // 4. Count Khata Customers from MongoDB
      if (customersJson.success && Array.isArray(customersJson.data)) {
        const khataOnly = customersJson.data.filter(
          (c: any) =>
            c.isKhata !== false &&
            String(c.name || "").trim().toLowerCase() !== "walk-in customer"
        );
        setKhataCustomerCount(khataOnly.length);
      } else {
        setKhataCustomerCount(0);
      }

      // 5. Extract Credit Recovered (Khata Payments) from MongoDB CustomerLedger
      if (ledgerJson.success && Array.isArray(ledgerJson.data)) {
        const recovered: KhataPaymentEntry[] = [];
        ledgerJson.data.forEach((entry: any, idx: number) => {
          const isCreditTx =
            entry.transactionType === "Credit" ||
            entry.type === "Credit" ||
            Number(entry.credit) > 0;
          const creditAmt = parseNumericAmount(entry.credit ?? (isCreditTx ? entry.amount : 0));

          if (isCreditTx && creditAmt > 0) {
            const dateStr =
              entry.date ||
              entry.dateLabel ||
              (entry.createdAt
                ? new Date(entry.createdAt).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "");

            recovered.push({
              id: entry._id || `pay-${idx}`,
              customerName: String(entry.customerName || entry.customer?.name || "Customer"),
              amount: creditAmt,
              date: dateStr,
              invoice: entry.invoice || "Payment",
            });
          }
        });
        setKhataPaymentsList(recovered);
      } else {
        setKhataPaymentsList([]);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard data from MongoDB:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  //* CHANGES APPLIED HERE: Verify signed JWT token via GET /api/auth/me instead of trusting localStorage role alone
  useEffect(() => {
    const currentDayIso = toLocalIsoDate(new Date());
    setTodayIso(currentDayIso);
    setSelectedProfitDate((prev) => prev || currentDayIso);

    const verifyAdminSession = async () => {
      const token = localStorage.getItem("gearx_token");
      if (!token) {
        router.push("/login");
        return;
      }

      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();

        if (!res.ok || !json.success || json.user?.role !== "Admin") {
          alert("Access Denied! You are not authorized as Admin for this page.");
          router.push(json.user?.role === "Cashier" ? "/pos" : "/login");
          return;
        }

        setAuthorized(true);
        loadDashboardFromMongo();
      } catch {
        router.push("/login");
      }
    };

    verifyAdminSession();
  }, [router, loadDashboardFromMongo]);

  //* CHANGES APPLIED HERE: Re-sync live MongoDB dashboard metrics on inventory/customer events
  useEffect(() => {
    if (!authorized) return;
    const handleSync = () => loadDashboardFromMongo();
    window.addEventListener("gearx_inventory_updated", handleSync);
    window.addEventListener("gearx_customers_updated", handleSync);
    return () => {
      window.removeEventListener("gearx_inventory_updated", handleSync);
      window.removeEventListener("gearx_customers_updated", handleSync);
    };
  }, [authorized, loadDashboardFromMongo]);

  if (!authorized || !todayIso) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#FFFBF5]">
        <p className="text-sm font-bold text-neutral-500">Checking authorization...</p>
      </div>
    );
  }

  const activeProfitDate = selectedProfitDate || todayIso;

  //* CHANGES APPLIED HERE: Prefer cost saved directly on Sale.items in MongoDB before falling back to live Product cost
  const resolveItemUnitCost = (soldItem: SoldItemEntry): number => {
    if (typeof soldItem.cost === "number" && soldItem.cost > 0) {
      return soldItem.cost;
    }

    const productId = soldItem.product || soldItem.id;
    const byId =
      productId !== undefined
        ? costCatalog.find((c) => String(c.id) === String(productId))
        : undefined;
    if (byId) return Number(byId.cost) || 0;

    const cleanName = String(soldItem.name || "").trim().toLowerCase();
    const byName = cleanName
      ? costCatalog.find((c) => c.name.trim().toLowerCase() === cleanName)
      : undefined;
    if (byName) return Number(byName.cost) || 0;

    return Math.round((Number(soldItem.price) || 0) * 0.78);
  };

  const computeSaleItemsTotalCost = (sale: StoredSale): number => {
    if (!Array.isArray(sale.items)) return 0;
    return sale.items.reduce((itemSum, soldItem) => {
      const qty = Number(soldItem.quantity) || 1;
      const unitCost = resolveItemUnitCost(soldItem);
      return itemSum + unitCost * qty;
    }, 0);
  };

  // Exact formula:
  // Daily Inflow = Cash Sale + Credit Recovered
  // Daily Profit = (Cash Sale + Credit Recovered) - Today Shop Expense - Today Sale Product Cost
  const computeDayMetrics = (targetIso: string) => {
    if (!targetIso) {
      return {
        cashSale: 0,
        creditSaleBooked: 0,
        creditRecovered: 0,
        dailyInflowSale: 0,
        dailyShopExpense: 0,
        dailyProductCost: 0,
        dailyProfit: 0,
        invoiceCount: 0,
      };
    }

    const daySales = salesList.filter(
      (s) => parseAnyDateToIso(s.billDate || s.createdAt, "") === targetIso
    );

    const cashSales = daySales.filter((s) => {
      const method =
        s.paymentMethod ||
        (s.customer?.includes("(Credit)") || s.customer?.includes("(Khata)") ? "Credit" : "Cash");
      return method === "Cash";
    });

    const creditSalesToday = daySales.filter((s) => {
      const method =
        s.paymentMethod ||
        (s.customer?.includes("(Credit)") || s.customer?.includes("(Khata)") ? "Credit" : "Cash");
      return method === "Credit";
    });

    const cashSale = cashSales.reduce(
      (sum, s) => sum + (Number(s.grandTotal ?? s.total) || 0),
      0
    );

    const creditSaleBooked = creditSalesToday.reduce(
      (sum, s) => sum + (Number(s.grandTotal ?? s.total) || 0),
      0
    );

    const dayPayments = khataPaymentsList.filter(
      (p) => parseAnyDateToIso(p.date, "") === targetIso
    );

    const creditRecovered = dayPayments.reduce(
      (sum, p) => sum + (Number(p.amount) || 0),
      0
    );

    const dayExpenses = expensesList.filter(
      (e) => parseAnyDateToIso(e.date, "") === targetIso
    );

    const dailyShopExpense = dayExpenses.reduce(
      (sum, e) => sum + (Number(e.amount) || 0),
      0
    );

    const dailyProductCost = daySales.reduce(
      (sum, sale) => sum + computeSaleItemsTotalCost(sale),
      0
    );

    const dailyInflowSale = cashSale + creditRecovered;
    const dailyProfit = dailyInflowSale - dailyShopExpense - dailyProductCost;

    return {
      cashSale,
      creditSaleBooked,
      creditRecovered,
      dailyInflowSale,
      dailyShopExpense,
      dailyProductCost,
      dailyProfit,
      invoiceCount: daySales.length,
    };
  };

  const todayMetrics = computeDayMetrics(todayIso);
  const selectedDayMetrics = computeDayMetrics(activeProfitDate);

  const chartDays = Array.from({ length: 12 }, (_, idx) => {
    const offset = idx - 11;
    const iso = shiftIsoDate(activeProfitDate, offset);
    const m = computeDayMetrics(iso);
    const dayNum = iso.split("-")[2] || String(idx + 1);
    return {
      iso,
      label: `D${dayNum}`,
      sale: m.dailyInflowSale,
      profit: m.dailyProfit,
    };
  });
  const maxChartSale = Math.max(...chartDays.map((d) => d.sale), 1);

  const recentActivities = [
    ...khataPaymentsList.slice(-2).reverse().map((p, i) => ({
      id: `pay-${p.id || i}`,
      text: `Khata payment received from ${p.customerName}`,
      time: p.date,
      amount: `+ Rs. ${p.amount.toLocaleString()}`,
    })),
    ...salesList.slice(0, 2).map((s, i) => ({
      id: `sale-${s.id || i}`,
      text: `Invoice ${s.id || "INV"} generated for ${s.customer || "Walk-in Customer"}`,
      time: s.createdAtLabel || "Recent",
      amount: `Rs. ${(Number(s.grandTotal ?? s.total) || 0).toLocaleString()}`,
    })),
    ...expensesList.slice(0, 1).map((e, i) => ({
      id: `exp-${e.id || i}`,
      text: `Expense recorded: ${e.title || "Shop Expense"} (${e.category || "General"})`,
      time: e.date || "Recent",
      amount: `- Rs. ${(Number(e.amount) || 0).toLocaleString()}`,
    })),
  ].slice(0, 4);

  const stats = [
    {
      title: `Today's Revenue (${formatReadableDate(todayIso)})`,
      value: `Rs. ${todayMetrics.dailyInflowSale.toLocaleString()}`,
      change: `Cash Rs. ${todayMetrics.cashSale.toLocaleString()}`,
      isPositive: true,
      icon: DollarSign,
      color: "text-[#E65100]",
      bg: "bg-orange-50",
    },
    {
      title: "Total Parts in Stock",
      value: `${totalStockUnits.toLocaleString()} items`,
      change: `${costCatalog.length} parts`,
      isPositive: true,
      icon: PackageCheck,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "Active Customers (Khata)",
      value: `${khataCustomerCount} Accounts`,
      change: "Live MongoDB",
      isPositive: true,
      icon: Users,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      title: "Low Stock Alerts",
      value: `${lowStockCount} Parts`,
      change: lowStockCount > 0 ? "Action required" : "Stock healthy",
      isPositive: lowStockCount === 0,
      icon: AlertTriangle,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
  ];

  const selectedMonthLabel = (() => {
    const [y, m] = activeProfitDate.split("-").map(Number);
    return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  })();

  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-4rem)] overflow-y-auto pr-2">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Admin Dashboard</h1>
          {/* CHANGES APPLIED HERE: Show live MongoDB sync status in dashboard subtitle */}
          <p className="text-xs text-neutral-500 font-medium mt-0.5">
            {loading
              ? "Syncing live metrics with MongoDB..."
              : `Welcome back, Administrator · GearX POS System · ${formatReadableDate(todayIso)}`}
          </p>
        </div>
        <div className="bg-orange-100 text-[#E65100] px-4 py-2 rounded-2xl font-bold text-xs">
          Counter 1 Active
        </div>
      </div>

      {/* Top Stats Cards Grid */}
      <div className="grid grid-cols-4 gap-5">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={index}
              className="bg-white border border-orange-100/80 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 rounded-xl ${stat.bg} ${stat.color}`}>
                  <Icon size={20} />
                </div>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                    stat.isPositive ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {stat.change}
                </span>
              </div>
              <div>
                <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">{stat.title}</p>
                <h3 className="text-xl font-bold text-neutral-900">{stat.value}</h3>
              </div>
            </div>
          );
        })}
      </div>

      {/* Daily Profit Breakdown Section */}
      <div className="bg-white border border-orange-100/80 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5 pb-4 border-b border-orange-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-orange-50 text-[#E65100]">
              <Calculator size={18} />
            </div>
            <div>
              <h2 className="font-bold text-neutral-900 text-sm">
                Daily Profit Breakdown — {formatReadableDate(activeProfitDate)}
                {activeProfitDate === todayIso ? " (Today)" : ""}
              </h2>
              <p className="text-[11px] text-neutral-500">
                (Cash Sale + Credit Recovered) − Shop Expense − Sold Products Cost = Daily Profit
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedProfitDate((prev) => shiftIsoDate(prev || todayIso, -1))}
              className="p-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-neutral-700 transition-all cursor-pointer"
              title="Previous Day"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="flex items-center gap-1.5 bg-orange-50/60 border border-orange-200/70 rounded-xl px-3 py-1.5">
              <Calendar size={14} className="text-[#E65100]" />
              <input
                type="date"
                value={activeProfitDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedProfitDate(e.target.value);
                }}
                className="bg-transparent text-xs font-bold text-neutral-800 focus:outline-none cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedProfitDate((prev) => shiftIsoDate(prev || todayIso, 1))}
              className="p-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-neutral-700 transition-all cursor-pointer"
              title="Next Day"
            >
              <ChevronRight size={16} />
            </button>

            {activeProfitDate !== todayIso && (
              <button
                type="button"
                onClick={() => setSelectedProfitDate(todayIso)}
                className="px-3 py-2 rounded-xl bg-[#E65100] hover:bg-[#d84800] text-white text-xs font-bold transition-all cursor-pointer"
              >
                Today
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-5 gap-3.5">
          {/* 1. Cash Sale */}
          <div className="bg-orange-50/30 border border-orange-100/80 rounded-2xl p-4">
            <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">Cash Sale</p>
            <h3 className="text-lg font-bold text-neutral-900">
              Rs. {selectedDayMetrics.cashSale.toLocaleString()}
            </h3>
            <p className="text-[11px] text-neutral-500 mt-1">
              Udhar Booked: Rs. {selectedDayMetrics.creditSaleBooked.toLocaleString()}
            </p>
          </div>

          {/* 2. Credit Recovered (Khata Payment) */}
          <div className="bg-blue-50/35 border border-blue-100/80 rounded-2xl p-4">
            <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wider mb-1">
              Credit Recovered
            </p>
            <h3 className="text-lg font-bold text-blue-700">
              + Rs. {selectedDayMetrics.creditRecovered.toLocaleString()}
            </h3>
            <p className="text-[11px] text-neutral-500 mt-1">
              Total Inflow: Rs. {selectedDayMetrics.dailyInflowSale.toLocaleString()}
            </p>
          </div>

          {/* 3. Today Shop Expense */}
          <div className="bg-red-50/30 border border-red-100/80 rounded-2xl p-4">
            <p className="text-[11px] font-bold text-red-500 uppercase tracking-wider mb-1">
              {activeProfitDate === todayIso ? "Today Shop Expense" : "Day Shop Expense"}
            </p>
            <h3 className="text-lg font-bold text-red-600">
              − Rs. {selectedDayMetrics.dailyShopExpense.toLocaleString()}
            </h3>
            <p className="text-[11px] text-neutral-500 mt-1">Deducted from inflow</p>
          </div>

          {/* 4. Today Sale Product Cost */}
          <div className="bg-amber-50/30 border border-amber-100/80 rounded-2xl p-4">
            <p className="text-[11px] font-bold text-amber-600 uppercase tracking-wider mb-1">
              {activeProfitDate === todayIso ? "Today Sale Product Cost" : "Day Sale Product Cost"}
            </p>
            <h3 className="text-lg font-bold text-amber-700">
              − Rs. {selectedDayMetrics.dailyProductCost.toLocaleString()}
            </h3>
            <p className="text-[11px] text-neutral-500 mt-1">All items left shop today</p>
          </div>

          {/* 5. Final Daily Profit */}
          <div
            className={`rounded-2xl p-4 border ${
              selectedDayMetrics.dailyProfit >= 0
                ? "bg-emerald-50/50 border-emerald-200/80"
                : "bg-red-50/60 border-red-200/80"
            }`}
          >
            <p
              className={`text-[11px] font-bold uppercase tracking-wider mb-1 ${
                selectedDayMetrics.dailyProfit >= 0 ? "text-emerald-700" : "text-red-700"
              }`}
            >
              Daily Profit
            </p>
            <h3
              className={`text-lg font-bold ${
                selectedDayMetrics.dailyProfit >= 0 ? "text-emerald-700" : "text-red-700"
              }`}
            >
              {selectedDayMetrics.dailyProfit < 0 ? "− " : ""}Rs.{" "}
              {Math.abs(selectedDayMetrics.dailyProfit).toLocaleString()}
            </h3>
            <p className="text-[11px] text-neutral-600 mt-1">
              Inflow − Expense − Cost
            </p>
          </div>
        </div>
      </div>

      {/* Middle Section: Quick Analytics & Recent Activities */}
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 bg-white border border-orange-100/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="font-bold text-neutral-900 text-sm">Daily Inflow Trend (Last 12 Days)</h2>
              <span className="text-xs text-neutral-400 font-medium">{selectedMonthLabel}</span>
            </div>
            <div className="h-48 flex items-end justify-between gap-3 pt-6 px-4 bg-orange-50/30 rounded-2xl border border-orange-100/60">
              {chartDays.map((day) => {
                const heightPct = day.sale > 0 ? Math.max(12, Math.round((day.sale / maxChartSale) * 100)) : 4;
                return (
                  <div key={day.iso} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      title={`${formatReadableDate(day.iso)}: Inflow Rs. ${day.sale.toLocaleString()} | Profit Rs. ${day.profit.toLocaleString()}`}
                      className="w-full bg-[#E65100]/80 hover:bg-[#E65100] rounded-t-lg transition-all"
                    ></div>
                    <span className="text-[10px] text-neutral-400 font-medium">{day.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="bg-white border border-orange-100/80 rounded-3xl p-6 shadow-sm flex flex-col">
          <h2 className="font-bold text-neutral-900 text-sm mb-4">Recent Shop Activity</h2>
          <div className="space-y-4 overflow-y-auto flex-1 pr-1">
            {recentActivities.length > 0 ? (
              recentActivities.map((act) => (
                <div key={act.id} className="pb-3 border-b border-orange-50 last:border-0">
                  <p className="text-xs font-bold text-neutral-800 mb-1 leading-snug">{act.text}</p>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-neutral-400 font-medium">{act.time}</span>
                    <span className="font-bold text-[#E65100]">{act.amount}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-neutral-400">No recent sales or expense records yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}