"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, Plus, Phone, X } from "lucide-react";

//* CHANGES APPLIED HERE: Added backend API_URL and removed localStorage/dummy customer data
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

type RawTx = {
  date: string;
  invoice: string;
  debit: number | "-";
  credit: number | "-";
  sourceInvoiceId?: string;
};

type LedgerEntry = {
  date: string;
  invoice: string;
  debit: number | "-";
  credit: number | "-";
  advance: number;
  balance: number;
};

type CustomerRecord = {
  id: string;
  name: string;
  phone: string;
  isKhata?: boolean;
  rawTxs: RawTx[];
};

function stripDecorations(rawName: string): string {
  return (rawName || "")
    .replace(/\s*\((Khata|Credit|Cash)\)\s*/gi, "")
    .split("·")[0]
    .trim();
}

function customerLookupKey(rawName: string): string {
  return stripDecorations(rawName).toLowerCase();
}

function computeCustomerSummary(rawTxs: RawTx[]) {
  let net = 0; // positive = due from customer, negative = advance with us
  let totalPurchases = 0;
  let paid = 0;

  const chronologicalRows: LedgerEntry[] = rawTxs.map((tx) => {
    const debitAmt = tx.debit !== "-" ? Number(tx.debit) || 0 : 0;
    const creditAmt = tx.credit !== "-" ? Number(tx.credit) || 0 : 0;

    totalPurchases += debitAmt;
    paid += creditAmt;
    net = net + debitAmt - creditAmt;

    return {
      date: tx.date,
      invoice: tx.invoice,
      debit: tx.debit,
      credit: tx.credit,
      advance: net < 0 ? Math.abs(net) : 0,
      balance: net > 0 ? net : 0,
    };
  });

  return {
    totalPurchases,
    paid,
    advance: net < 0 ? Math.abs(net) : 0,
    balance: net > 0 ? net : 0,
    ledger: [...chronologicalRows].reverse(),
  };
}

export default function CustomersPage() {
  //* CHANGES APPLIED HERE: Replaced initialCustomers & localStorage state with live MongoDB state
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState("");

  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");


  //* CHANGES APPLIED HERE: Fetch live Khata customers & ledger entries matching exact CustomerLedger schema fields (transactionType, invoice, date)
  const fetchCustomersAndLedgers = useCallback(async () => {
    try {
      setLoading(true);
      const [custRes, ledgerRes] = await Promise.all([
        fetch(`${API_URL}/setup/customers`),
        fetch(`${API_URL}/sales/ledger`),
      ]);

      const custJson = await custRes.json();
      const ledgerJson = await ledgerRes.json();

      const rawCustomers: any[] = custJson.success && Array.isArray(custJson.data) ? custJson.data : [];
      const rawEntries: any[] = ledgerJson.success && Array.isArray(ledgerJson.data) ? ledgerJson.data : [];

      const byKey = new Map<string, CustomerRecord>();

      // 1. Register Khata customers from MongoDB customers collection
      rawCustomers.forEach((c: any) => {
        if (c.isKhata === false) return;
        const cleanName = stripDecorations(c.name || "") || "Customer";
        const key = customerLookupKey(cleanName);
        if (!key || key === "walk-in customer") return;

        if (!byKey.has(key)) {
          byKey.set(key, {
            id: c._id,
            name: cleanName,
            phone: c.phone || "0300-0000000",
            isKhata: true,
            rawTxs: [],
          });
        }
      });

      // 2. Attach chronological Debit/Credit entries from MongoDB customer-ledgers
      const sortedEntries = [...rawEntries].sort(
        (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
      );

      sortedEntries.forEach((entry: any) => {
        //* FIX: entries of deleted customers stay in MongoDB for the Dashboard, but are not listed here
        if (entry.archived) return;
        const cleanName = stripDecorations(entry.customerName || entry.customer?.name || "");
        const key = customerLookupKey(cleanName);
        if (!key || key === "walk-in customer") return;

        if (!byKey.has(key)) {
          byKey.set(key, {
            id: entry.customer?._id || `ledger-${key}`,
            name: cleanName,
            phone: entry.customer?.phone || "0300-0000000",
            isKhata: true,
            rawTxs: [],
          });
        }

        const dateLabel =
          entry.date ||
          entry.dateLabel ||
          (entry.createdAt
            ? new Date(entry.createdAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "Today");

        const isDebit =
          entry.transactionType === "Debit" ||
          entry.type === "Debit" ||
          Number(entry.debit) > 0;
        const debitVal = isDebit ? Number(entry.debit ?? entry.amount) || 0 : "-";
        const creditVal = !isDebit ? Number(entry.credit ?? entry.amount) || 0 : "-";

        byKey.get(key)!.rawTxs.push({
          date: dateLabel,
          invoice: entry.invoice || entry.sourceInvoiceId || entry.reference || (isDebit ? "Credit Sale" : "Payment"),
          debit: debitVal,
          credit: creditVal,
        });
      });

      const merged = Array.from(byKey.values());
      setCustomers(merged);

      if (merged.length > 0) {
        setSelectedCustomerId((prev) =>
          merged.some((c) => c.id === prev) ? prev : merged[0].id
        );
      }
    } catch (err) {
      console.error("Failed to fetch customers/ledger from MongoDB:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  //* CHANGES APPLIED HERE: Sync with MongoDB on mount and whenever POS updates customers
  useEffect(() => {
    const formattedToday = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    setPaymentDate((prev) => prev || formattedToday);

    fetchCustomersAndLedgers();

    const handleSync = () => fetchCustomersAndLedgers();
    window.addEventListener("gearx_customers_updated", handleSync);
    return () => {
      window.removeEventListener("gearx_customers_updated", handleSync);
    };
  }, [fetchCustomersAndLedgers]);

  //* FIX (Customer delete): calls DELETE /api/setup/customers/:id
  const handleDeleteCustomer = async (cust: { id: string; name: string }) => {
    if (!confirm(`Delete customer "${cust.name}" from MongoDB?`)) return;
    try {
      const res = await fetch(`${API_URL}/setup/customers/${cust.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.success) {
        alert(json.message || "Could not delete this customer.");
        return;
      }
      setSelectedCustomerId("");
      await fetchCustomersAndLedgers();
      window.dispatchEvent(new Event("gearx_customers_updated"));
    } catch (err) {
      console.error("Delete customer error:", err);
      alert("Network error: make sure the backend is running.");
    }
  };

  const enrichedCustomers = customers.map((c) => ({
    ...c,
    ...computeCustomerSummary(c.rawTxs),
  }));

  const selectedCustomer =
    enrichedCustomers.find((c) => c.id === selectedCustomerId) || enrichedCustomers[0];

  const filteredCustomers = enrichedCustomers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm)
  );

  //* CHANGES APPLIED HERE: Send amountPaid & dateString matching salesController.addPaymentHistory
  const handleReceivePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(paymentAmount);
    if (!amt || amt <= 0 || !selectedCustomer || saving) return;

    const effectiveDate =
      paymentDate.trim() ||
      new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

    try {
      setSaving(true);
      const res = await fetch(`${API_URL}/sales/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: selectedCustomer.id.startsWith("ledger-") ? undefined : selectedCustomer.id,
          customerName: selectedCustomer.name,
          amountPaid: amt,
          dateString: effectiveDate,
        }),
      });
      const json = await res.json();
      if (json.success) {
        await fetchCustomersAndLedgers();
        window.dispatchEvent(new Event("gearx_customers_updated"));
        setPaymentAmount("");
        setShowPaymentModal(false);
      } else {
        alert(json.message || "Failed to save payment in MongoDB.");
      }
    } catch (err) {
      console.error("Receive payment error:", err);
      alert("Network error: Make sure GearX_Backend is running on port 5000.");
    } finally {
      setSaving(false);
    }
  };

  //* CHANGES APPLIED HERE: POST /api/setup/customers to create new Khata customer in MongoDB
  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = stripDecorations(newCustName);
    if (!trimmed || saving) return;
    const key = customerLookupKey(trimmed);
    const phone = newCustPhone.trim() || "0300-0000000";

    const existing = customers.find((c) => customerLookupKey(c.name) === key);
    if (existing) {
      setSelectedCustomerId(existing.id);
      setNewCustName("");
      setNewCustPhone("");
      setShowAddCustomerModal(false);
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(`${API_URL}/setup/customers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          phone,
          isKhata: true,
        }),
      });
      const json = await res.json();
      if (json.success && json.data?._id) {
        await fetchCustomersAndLedgers();
        setSelectedCustomerId(json.data._id);
        window.dispatchEvent(new Event("gearx_customers_updated"));
        setNewCustName("");
        setNewCustPhone("");
        setShowAddCustomerModal(false);
      } else {
        alert(json.message || "Failed to add customer.");
      }
    } catch (err) {
      console.error("Add customer error:", err);
      alert("Network error: Make sure GearX_Backend is running on port 5000.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex gap-6 h-[calc(100vh-4rem)]">
      {/* Left Sidebar: Customers List */}
      <div className="w-96 bg-white border border-orange-100/80 rounded-3xl p-5 flex flex-col shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-neutral-900 tracking-tight">Customers</h1>
            {/* CHANGES APPLIED HERE: Live MongoDB Khata account counter */}
            <p className="text-[11px] text-neutral-400 font-medium">
              {loading ? "Syncing..." : `${customers.length} Khata accounts`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddCustomerModal(true)}
            className="bg-[#E65100] text-white p-2 rounded-xl hover:bg-[#d84800] transition-all shadow-sm cursor-pointer"
            title="Add Customer"
          >
            <Plus size={16} />
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative mb-4">
          <Search className="absolute left-3.5 top-3 text-neutral-400" size={16} />
          <input
            type="text"
            placeholder="Search name or phone"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-orange-50/40 border border-orange-100 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 transition-all"
          />
        </div>

        {/* Customers Cards List */}
        <div className="space-y-3 overflow-y-auto pr-1 flex-1">
          {/* CHANGES APPLIED HERE: Added loading and empty state handling */}
          {loading ? (
            <p className="text-xs text-neutral-400 text-center py-8">Loading Khata customers...</p>
          ) : filteredCustomers.length === 0 ? (
            <p className="text-xs text-neutral-400 text-center py-8">
              No Khata customers yet. Click + to add one.
            </p>
          ) : (
            filteredCustomers.map((cust) => {
              const isSelected = selectedCustomer?.id === cust.id;
              return (
                <div
                  key={cust.id}
                  onClick={() => setSelectedCustomerId(cust.id)}
                  className={`p-4 rounded-2xl cursor-pointer transition-all border ${
                    isSelected
                      ? "bg-orange-50/70 border-orange-200 shadow-sm"
                      : "bg-white border-orange-100/60 hover:bg-orange-50/30"
                  }`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="font-bold text-xs text-neutral-900">{cust.name}</h3>
                    {cust.advance > 0 ? (
                      <span className="font-bold text-xs text-emerald-600">
                        Advanced: Rs. {cust.advance.toLocaleString()}
                      </span>
                    ) : (
                      <span
                        className={`font-bold text-xs ${
                          cust.balance > 0 ? "text-[#E65100]" : "text-emerald-600"
                        }`}
                      >
                        Rs. {cust.balance.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-400 font-medium flex items-center gap-1">
                    <Phone size={11} />
                    {cust.phone}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Section: Detailed Customer Ledger */}
      <div className="flex-1 flex flex-col gap-6 min-h-0">
        {/* Customer Header Card */}
        <div className="bg-white border border-orange-100/80 rounded-3xl p-6 flex items-center justify-between shadow-sm">
          <div>
            <h2 className="text-xl font-bold text-neutral-900">
              {selectedCustomer?.name || "Select a Customer"}
            </h2>
            <p className="text-xs text-neutral-400 font-medium">
              {selectedCustomer ? `${selectedCustomer.phone} · Customer ledger` : "MongoDB Khata Ledger"}
            </p>
          </div>
          {selectedCustomer && (
            <div className="flex gap-2">
            {/* FIX (Customer delete) */}
            <button
              type="button"
              onClick={() => handleDeleteCustomer(selectedCustomer)}
              className="border border-red-200 text-red-600 hover:bg-red-50 px-5 py-3 rounded-2xl font-bold text-xs transition-all cursor-pointer"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setShowPaymentModal(true)}
              className="bg-[#E65100] hover:bg-[#d84800] text-white px-5 py-3 rounded-2xl font-bold text-xs shadow-md shadow-orange-500/20 transition-all cursor-pointer"
            >
              Receive Payment
            </button>
            </div>
          )}
        </div>

        {/* Summary Metrics Cards */}
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-white border border-orange-100/80 rounded-2xl p-4 shadow-sm">
            <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
              Total Purchases
            </p>
            <h3 className="text-lg font-bold text-neutral-900">
              Rs. {(selectedCustomer?.totalPurchases ?? 0).toLocaleString()}
            </h3>
          </div>
          <div className="bg-white border border-orange-100/80 rounded-2xl p-4 shadow-sm">
            <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
              Paid
            </p>
            <h3 className="text-lg font-bold text-neutral-900">
              Rs. {(selectedCustomer?.paid ?? 0).toLocaleString()}
            </h3>
          </div>
          <div className="bg-white border border-orange-100/80 rounded-2xl p-4 shadow-sm">
            <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
              Advanced
            </p>
            <h3 className="text-lg font-bold text-emerald-600">
              Rs. {(selectedCustomer?.advance ?? 0).toLocaleString()}
            </h3>
          </div>
          <div className="bg-white border border-orange-100/80 rounded-2xl p-4 shadow-sm">
            <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
              Remaining Balance
            </p>
            <h3 className="text-lg font-bold text-[#E65100]">
              Rs. {(selectedCustomer?.balance ?? 0).toLocaleString()}
            </h3>
          </div>
        </div>

        {/* Ledger Transaction History Table */}
        <div className="bg-white border border-orange-100/80 rounded-3xl overflow-y-auto shadow-sm flex-1 min-h-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-orange-50/40 border-b border-orange-100 text-[11px] font-bold text-neutral-500 uppercase tracking-wider sticky top-0 z-10">
                  <th className="py-4 px-6">Date</th>
                  <th className="py-4 px-6">Invoice</th>
                  <th className="py-4 px-6">Debit</th>
                  <th className="py-4 px-6">Credit</th>
                  <th className="py-4 px-6">Advanced</th>
                  <th className="py-4 px-6 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-orange-50 text-xs">
                {(selectedCustomer?.ledger ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-neutral-400 font-medium">
                      No Khata transactions recorded for this customer yet.
                    </td>
                  </tr>
                ) : (
                  (selectedCustomer?.ledger ?? []).map((row, index) => (
                    <tr key={index} className="hover:bg-orange-50/20 transition-all">
                      <td className="py-4 px-6 font-medium text-neutral-500">{row.date}</td>
                      <td className="py-4 px-6 font-bold text-neutral-900">{row.invoice}</td>
                      <td className="py-4 px-6 font-semibold text-neutral-700">
                        {row.debit !== "-" ? `Rs. ${Number(row.debit).toLocaleString()}` : "-"}
                      </td>
                      <td className="py-4 px-6 font-semibold text-emerald-600">
                        {row.credit !== "-" ? `Rs. ${Number(row.credit).toLocaleString()}` : "-"}
                      </td>
                      <td className="py-4 px-6 font-bold text-emerald-600">
                        {row.advance > 0 ? `Rs. ${row.advance.toLocaleString()}` : "-"}
                      </td>
                      <td className="py-4 px-6 font-bold text-[#E65100] text-right">
                        Rs. {Number(row.balance).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Receive Payment Popup Modal */}
      {showPaymentModal && selectedCustomer && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-orange-100 rounded-3xl max-w-sm w-full p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowPaymentModal(false)}
              className="absolute right-4 top-4 text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="text-base font-bold text-neutral-900 mb-1">
              Receive Payment — {selectedCustomer.name}
            </h3>
            <p className="text-xs text-neutral-500 mb-4">
              Current Balance: Rs. {selectedCustomer.balance.toLocaleString()} · Advanced: Rs.{" "}
              {selectedCustomer.advance.toLocaleString()}
            </p>

            <form onSubmit={handleReceivePayment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Amount Received (Rs.)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="e.g. 5000"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">Date</label>
                <input
                  type="text"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                />
              </div>

              {/* CHANGES APPLIED HERE: Disabled submit button while saving to MongoDB */}
              <button
                type="submit"
                disabled={saving}
                className="w-full bg-[#E65100] hover:bg-[#d84800] disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition-all cursor-pointer"
              >
                {saving ? "Saving to MongoDB..." : "Save Payment"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Customer Modal ('+' button) */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-orange-100 rounded-3xl max-w-sm w-full p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowAddCustomerModal(false)}
              className="absolute right-4 top-4 text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="text-base font-bold text-neutral-900 mb-4">Add Khata Customer</h3>
            <form onSubmit={handleAddCustomer} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">Customer Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tariq Autos"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">Phone</label>
                <input
                  type="text"
                  placeholder="0300-1234567"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                />
              </div>
              {/* CHANGES APPLIED HERE: Disabled submit button while saving to MongoDB */}
              <button
                type="submit"
                disabled={saving}
                className="w-full bg-[#E65100] hover:bg-[#d84800] disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition-all cursor-pointer"
              >
                {saving ? "Saving..." : "Save Customer"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
