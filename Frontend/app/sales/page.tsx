"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, Eye, Trash2, Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

type SoldItemDetail = {
  name: string;
  quantity: number;
};

type SaleRow = {
  mongoId: string;
  id: string;
  date: string;
  isoDate: string;
  customer: string;
  items: number;
  soldItemDetails: SoldItemDetail[];
  total: number;
  payment: string;
};

const toIsoDateString = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseSaleIsoDate = (rawDate: string | undefined, fallbackIso: string): string => {
  if (!rawDate) return fallbackIso;
  if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
    return rawDate.slice(0, 10);
  }
  const parsed = new Date(rawDate);
  if (!Number.isNaN(parsed.getTime())) {
    return toIsoDateString(parsed);
  }
  return fallbackIso;
};

const formatDisplayDateLabel = (isoDate: string) => {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function SalesPage() {
  const router = useRouter();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [selectedSoldItem, setSelectedSoldItem] = useState("");

  const [todayIso, setTodayIso] = useState<string>("");
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>("today");
  const [showCalendarPopup, setShowCalendarPopup] = useState(false);

  const [calendarMonth, setCalendarMonth] = useState<number>(10);
  const [calendarYear, setCalendarYear] = useState<number>(2026);
  const calendarContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showCalendarPopup) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        calendarContainerRef.current &&
        !calendarContainerRef.current.contains(e.target as Node)
      ) {
        setShowCalendarPopup(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showCalendarPopup]);

  const fetchSalesFromMongo = useCallback(async (currentDay: string) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/sales`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const mapped: SaleRow[] = json.data.map((s: any, idx: number) => {
          const details: SoldItemDetail[] = Array.isArray(s.items)
            ? s.items.map((i: any) => ({
                name: i.name || "Spare Part",
                quantity: Number(i.quantity) || 1,
              }))
            : [];

          const totalQty =
            details.length > 0
              ? details.reduce((acc, d) => acc + d.quantity, 0)
              : 0;

          const isoDate = parseSaleIsoDate(s.billDate || s.createdAt, currentDay);
          const dateLabel =
            s.createdAtLabel ||
            (s.createdAt
              ? new Date(s.createdAt).toLocaleString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : isoDate);

          const customerLabel =
            s.customer?.name || s.customerName || "Walk-in Customer";

          return {
            mongoId: s._id,
            id: s.invoiceId || `INV-${String(s._id || idx).slice(-4).toUpperCase()}`,
            date: dateLabel,
            isoDate,
            customer: customerLabel,
            items: totalQty,
            soldItemDetails: details,
            total: Number(s.grandTotal ?? s.totalAmount) || 0,
            payment: s.paymentMethod || "Cash",
          };
        });
        setSales(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch sales from MongoDB:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const now = new Date();
    const currentDay = toIsoDateString(now);
    setTodayIso(currentDay);
    setCalendarMonth(now.getMonth());
    setCalendarYear(now.getFullYear());
    fetchSalesFromMongo(currentDay);
  }, [fetchSalesFromMongo]);

  const handleDeleteSale = async (sale: SaleRow) => {
    if (!confirm(`Delete invoice ${sale.id}? This will restore item stock in MongoDB.`)) return;
    try {
      const res = await fetch(`${API_URL}/sales/${sale.mongoId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        await fetchSalesFromMongo(todayIso);
        window.dispatchEvent(new Event("gearx_inventory_updated"));
        window.dispatchEvent(new Event("gearx_customers_updated"));
      } else {
        //* FIX (Bug 4): tell the user when the delete fails (e.g. sale already deleted in DB)
        alert(json.message || "Could not delete this sale.");
        await fetchSalesFromMongo(todayIso);
      }
    } catch (err) {
      console.error("Failed to delete sale:", err);
      alert("Network error: make sure the backend is running.");
    }
  };

  if (!todayIso) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <p className="text-xs font-bold text-neutral-400">Loading sales history...</p>
      </div>
    );
  }

  const [yearNum, monthNum, dayNum] = todayIso.split("-").map(Number);
  const currentMonthPrefix = todayIso.slice(0, 7);
  const currentDayOfMonth = dayNum || 23;
  const currentMonthNameUpper = new Date(
    yearNum || 2026,
    (monthNum || 11) - 1,
    1
  )
    .toLocaleDateString("en-US", { month: "long" })
    .toUpperCase();

  const dateScopedSales = sales.filter((sale) => {
    if (selectedDateFilter === "today") {
      return sale.isoDate === todayIso;
    }
    if (selectedDateFilter === "all") {
      return (
        sale.isoDate.startsWith(`${currentMonthPrefix}-`) &&
        sale.isoDate <= todayIso
      );
    }
    return sale.isoDate === selectedDateFilter;
  });

  const paymentScopedForCards = dateScopedSales.filter((sale) =>
    paymentFilter === "All" ? true : sale.payment === paymentFilter
  );

  const filteredSales = dateScopedSales.filter((sale) => {
    const matchesSearch =
      sale.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sale.customer.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPayment =
      paymentFilter === "All" ? true : sale.payment === paymentFilter;
    return matchesSearch && matchesPayment;
  });

  let salesCardHeading = "TODAY'S SALES";
  if (selectedDateFilter === "today") {
    salesCardHeading = `TODAY'S SALES (${formatDisplayDateLabel(todayIso)})`;
  } else if (selectedDateFilter === "all") {
    salesCardHeading = `${currentMonthNameUpper} SALES (DAYS 1–${currentDayOfMonth})`;
  } else {
    salesCardHeading = `${formatDisplayDateLabel(selectedDateFilter).toUpperCase()} SALES`;
  }

  const displayedSalesAmount = paymentScopedForCards.reduce((acc, s) => acc + s.total, 0);
  const displayedInvoicesCount = paymentScopedForCards.length;
  const displayedItemsSold = paymentScopedForCards.reduce((acc, s) => acc + s.items, 0);

  const itemFrequencyMap = new Map<string, number>();
  paymentScopedForCards.forEach((sale) => {
    if (sale.soldItemDetails && sale.soldItemDetails.length > 0) {
      sale.soldItemDetails.forEach((detail) => {
        const prevCount = itemFrequencyMap.get(detail.name) || 0;
        itemFrequencyMap.set(detail.name, prevCount + detail.quantity);
      });
    } else if (sale.items > 0) {
      const fallbackName = `${sale.id} Items`;
      itemFrequencyMap.set(fallbackName, (itemFrequencyMap.get(fallbackName) || 0) + sale.items);
    }
  });

  const soldItemsBreakdown = Array.from(itemFrequencyMap.entries()).map(([name, count]) => ({
    name,
    count,
  }));

  const monthLabel = new Date(calendarYear, calendarMonth, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const firstDayOfMonth = new Date(calendarYear, calendarMonth, 1).getDay();
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();

  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarCells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    calendarCells.push(day);
  }

  const handlePrevMonth = () => {
    if (calendarMonth === 0) {
      setCalendarMonth(11);
      setCalendarYear((y) => y - 1);
    } else {
      setCalendarMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarMonth === 11) {
      setCalendarMonth(0);
      setCalendarYear((y) => y + 1);
    } else {
      setCalendarMonth((m) => m + 1);
    }
  };

  const handleSelectCalendarDay = (day: number) => {
    const mStr = String(calendarMonth + 1).padStart(2, "0");
    const dStr = String(day).padStart(2, "0");
    const chosenIso = `${calendarYear}-${mStr}-${dStr}`;
    setSelectedDateFilter(chosenIso);
    setShowCalendarPopup(false);
  };

  const dateButtonLabel =
    selectedDateFilter === "today"
      ? "Date: Today"
      : selectedDateFilter === "all"
      ? `Date: All Dates (${currentMonthNameUpper.slice(0, 3)} 1–${currentDayOfMonth})`
      : `Date: ${formatDisplayDateLabel(selectedDateFilter)}`;

  const activeHighlightIso =
    selectedDateFilter === "today"
      ? todayIso
      : selectedDateFilter === "all"
      ? null
      : selectedDateFilter;

  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-4rem)]">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Sales History</h1>
        <p className="text-xs text-neutral-500 font-medium mt-0.5">
          {loading ? "Syncing with MongoDB..." : `${sales.length} total invoices in MongoDB`}
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-5 shrink-0">
        <div className="bg-white border border-orange-100/80 rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
            {salesCardHeading}
          </p>
          <h2 className="text-2xl font-bold text-[#E65100]">
            Rs. {displayedSalesAmount.toLocaleString()}
          </h2>
        </div>

        <div className="bg-white border border-orange-100/80 rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
            {selectedDateFilter === "today" ? "Invoices Today" : "Matching Invoices"}
          </p>
          <h2 className="text-2xl font-bold text-neutral-900">{displayedInvoicesCount}</h2>
        </div>

        <div className="bg-white border border-orange-100/80 rounded-2xl p-5 shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
              Items Sold
            </p>
            <h2 className="text-2xl font-bold text-neutral-900">{displayedItemsSold}</h2>
          </div>

          <select
            value={selectedSoldItem}
            onChange={(e) => setSelectedSoldItem(e.target.value)}
            className="bg-orange-50/60 border border-orange-200/70 rounded-xl px-3 py-2 text-[11px] font-bold text-neutral-800 focus:outline-none cursor-pointer max-w-[175px]"
            title="Sold items breakdown"
          >
            <option value="">Sold items ({soldItemsBreakdown.length})</option>
            {soldItemsBreakdown.map((entry) => (
              <option key={entry.name} value={entry.name}>
                {entry.name} — {entry.count} {entry.count === 1 ? "time" : "times"}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <div className="flex items-center justify-between gap-4 bg-white border border-orange-100/80 p-4 rounded-2xl shadow-sm shrink-0">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-3 text-neutral-400" size={18} />
          <input
            type="text"
            placeholder="Search invoice # or customer"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-orange-50/30 border border-orange-100 rounded-xl pl-11 pr-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 transition-all"
          />
        </div>

        <div className="flex items-center gap-3 relative" ref={calendarContainerRef}>
          <button
            type="button"
            onClick={() => {
              const targetIso =
                selectedDateFilter !== "today" && selectedDateFilter !== "all"
                  ? selectedDateFilter
                  : todayIso;
              const [ty, tm] = targetIso.split("-").map(Number);
              setCalendarMonth((tm || 11) - 1);
              setCalendarYear(ty || 2026);
              setShowCalendarPopup((prev) => !prev);
            }}
            className="flex items-center gap-2 bg-orange-50/50 hover:bg-orange-100/60 border border-orange-100 px-4 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 transition-all cursor-pointer"
          >
            <Calendar size={14} className="text-[#E65100]" />
            <span>{dateButtonLabel}</span>
          </button>

          {selectedDateFilter !== "today" && (
            <button
              type="button"
              onClick={() => setSelectedDateFilter("today")}
              title="Reset to Today"
              className="p-2 bg-orange-50 hover:bg-orange-100 text-[#E65100] rounded-xl transition-all cursor-pointer"
            >
              <X size={14} />
            </button>
          )}

          {/* Interactive Month & Year Calendar Popup */}
          {showCalendarPopup && (
            <div className="absolute right-0 top-12 w-72 bg-white border border-orange-100 rounded-2xl shadow-xl p-4 z-40">
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1.5 rounded-lg hover:bg-orange-50 text-neutral-600 cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-xs font-bold text-neutral-900">{monthLabel}</span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1.5 rounded-lg hover:bg-orange-50 text-neutral-600 cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-neutral-400 mb-1.5">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {calendarCells.map((day, idx) => {
                  if (day === null) {
                    return <div key={`empty-${idx}`} className="h-8" />;
                  }
                  const cellIso = `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(
                    day
                  ).padStart(2, "0")}`;
                  const isSelected = cellIso === activeHighlightIso;
                  const isToday = cellIso === todayIso;

                  return (
                    <button
                      key={cellIso}
                      type="button"
                      onClick={() => handleSelectCalendarDay(day)}
                      className={`h-8 rounded-lg font-semibold transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[#E65100] text-white font-bold shadow-sm"
                          : isToday
                          ? "bg-orange-100 text-[#E65100] font-bold"
                          : "text-neutral-700 hover:bg-orange-50"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-orange-100">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateFilter("today");
                    setShowCalendarPopup(false);
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-[#E65100] text-[11px] font-bold cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateFilter("all");
                    setShowCalendarPopup(false);
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-[11px] font-bold cursor-pointer"
                >
                  All Dates
                </button>
              </div>
            </div>
          )}

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="bg-orange-50/50 border border-orange-100 px-4 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 focus:outline-none cursor-pointer"
          >
            <option value="All">Payment: All</option>
            <option value="Cash">Cash</option>
            <option value="Credit">Credit</option>
          </select>
        </div>
      </div>

      {/* Sales Table Card */}
      <div className="bg-white border border-orange-100/80 rounded-3xl overflow-y-auto shadow-sm flex-1 min-h-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-orange-50/40 border-b border-orange-100 text-[11px] font-bold text-neutral-500 uppercase tracking-wider sticky top-0 z-10">
                <th className="py-4 px-6">Invoice #</th>
                <th className="py-4 px-6">Date</th>
                <th className="py-4 px-6">Customer</th>
                <th className="py-4 px-6">Items</th>
                <th className="py-4 px-6">Total</th>
                <th className="py-4 px-6">Payment</th>
                <th className="py-4 px-6 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-50 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-400 font-medium">
                    Loading invoices from MongoDB...
                  </td>
                </tr>
              ) : filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-400 font-medium">
                    No invoices found for the selected date/filter. Click &quot;All Dates&quot; in the calendar to view all MongoDB sales.
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => (
                  <tr key={sale.mongoId} className="hover:bg-orange-50/20 transition-all">
                    <td className="py-4 px-6 font-bold text-neutral-900">{sale.id}</td>
                    <td className="py-4 px-6 font-medium text-neutral-500">{sale.date}</td>
                    <td className="py-4 px-6 font-bold text-neutral-800">{sale.customer}</td>
                    <td className="py-4 px-6 text-neutral-600">{sale.items}</td>
                    <td className="py-4 px-6 font-bold text-[#E65100]">
                      Rs. {sale.total.toLocaleString()}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                          sale.payment === "Cash"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                            : "bg-amber-50 text-amber-700 border border-amber-200/60"
                        }`}
                      >
                        {sale.payment}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => router.push(`/receipt/${sale.id}`)}
                          className="px-3.5 py-1.5 bg-orange-50 text-[#E65100] hover:bg-orange-100 rounded-xl font-bold text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye size={13} />
                          View
                        </button>
                        <button
                          onClick={() => handleDeleteSale(sale)}
                          className="p-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl transition-all inline-flex items-center justify-center cursor-pointer"
                          title="Delete Invoice & Restore Stock"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}