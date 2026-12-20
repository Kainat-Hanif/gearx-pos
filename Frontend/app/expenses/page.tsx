"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, Plus, Pencil, Trash2, Calendar, Receipt, X } from "lucide-react";

//* CHANGES APPLIED HERE: Added backend API_URL and removed localStorage/dummy expenses data
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

type ExpenseCategory = "Utilities" | "Maintenance" | "Rent" | "General";

type ExpenseItem = {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  addedBy: string;
};

function getFormattedToday(): string {
  return new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ExpensesPage() {
  //* CHANGES APPLIED HERE: Replaced initialExpenses & localStorage state with live MongoDB state
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentRole, setCurrentRole] = useState<"Admin" | "Cashier">("Admin");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  // Add / Edit Expense Modal state
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Utilities");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [addedBy, setAddedBy] = useState("Admin");

  //* CHANGES APPLIED HERE: Fetch live shop expenses from MongoDB (GET /api/purchases/expenses)
  const fetchExpensesFromMongo = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/purchases/expenses`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const mapped: ExpenseItem[] = json.data.map((e: any) => ({
          id: e._id,
          title: e.title || e.description || "Expense",
          category: (["Utilities", "Maintenance", "Rent", "General"].includes(e.category)
            ? e.category
            : "General") as ExpenseCategory,
          amount: Number(e.amount) || 0,
          date:
            e.dateLabel ||
            (e.date
              ? new Date(e.date).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : getFormattedToday()),
          addedBy: e.addedBy || "Admin",
        }));
        setExpenses(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch expenses from MongoDB:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  //* CHANGES APPLIED HERE: Load active user role and trigger initial MongoDB fetch
  useEffect(() => {
    const savedRole = localStorage.getItem("userRole");
    const role: "Admin" | "Cashier" = savedRole === "Cashier" ? "Cashier" : "Admin";
    setCurrentRole(role);
    setAddedBy(role);
    setDate(getFormattedToday());
    fetchExpensesFromMongo();
  }, [fetchExpensesFromMongo]);

  const categories = ["All", "Utilities", "Maintenance", "Rent", "General"];

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCategory("Utilities");
    setAmount("");
    setDate(getFormattedToday());
    setAddedBy(currentRole);
  };

  const openAddModal = () => {
    resetForm();
    setShowExpenseModal(true);
  };

  const openEditModal = (item: ExpenseItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setAmount(String(item.amount));
    setDate(item.date);
    setAddedBy(item.addedBy);
    setShowExpenseModal(true);
  };

  //* CHANGES APPLIED HERE: Create (POST) or Update (PUT) expense directly in MongoDB
  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const numericAmount = Number(amount);
    if (!trimmedTitle || !numericAmount || numericAmount <= 0 || saving) return;

    const payload = {
      title: trimmedTitle,
      description: trimmedTitle,
      category,
      amount: numericAmount,
      dateLabel: date.trim() || getFormattedToday(),
      addedBy: addedBy.trim() || currentRole,
    };

    try {
      setSaving(true);
      const url =
        editingId !== null
          ? `${API_URL}/purchases/expenses/${editingId}`
          : `${API_URL}/purchases/expenses`;
      const method = editingId !== null ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (json.success) {
        await fetchExpensesFromMongo();
        resetForm();
        setShowExpenseModal(false);
      } else {
        alert(json.message || "Failed to save expense in MongoDB.");
      }
    } catch (err) {
      console.error("Save expense error:", err);
      alert("Network error: Make sure GearX_Backend is running on port 5000.");
    } finally {
      setSaving(false);
    }
  };

  //* CHANGES APPLIED HERE: Delete expense from MongoDB (DELETE /api/purchases/expenses/:id)
  const handleDeleteExpense = async (id: string) => {
    if (!confirm("Delete this expense from MongoDB?")) return;
    try {
      const res = await fetch(`${API_URL}/purchases/expenses/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        await fetchExpensesFromMongo();
      } else {
        //* FIX: tell the user when the delete fails
        alert(json.message || "Could not delete this expense.");
        await fetchExpensesFromMongo();
      }
    } catch (err) {
      console.error("Delete expense error:", err);
      alert("Network error: make sure the backend is running.");
    }
  };

  const filteredExpenses = expenses.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "All" || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const totalExpensesMonth = expenses.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-4rem)]">
      {/* Top Header & Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Shop Expenses</h1>
          {/* CHANGES APPLIED HERE: Live MongoDB sync status subtitle */}
          <p className="text-xs text-neutral-500 font-medium mt-0.5">
            {loading ? "Syncing with MongoDB..." : `${expenses.length} expenses synced with MongoDB`}
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="bg-[#E65100] hover:bg-[#d84800] text-white px-5 py-3 rounded-2xl font-bold text-xs flex items-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
        >
          <Plus size={16} />
          <span>Add New Expense</span>
        </button>
      </div>

      {/* Summary Card */}
      <div className="grid grid-cols-3 gap-5">
        <div className="bg-white border border-orange-100/80 rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
            Total Expenses (All Recorded)
          </p>
          <h2 className="text-2xl font-bold text-[#E65100]">
            Rs. {totalExpensesMonth.toLocaleString()}
          </h2>
        </div>
        <div className="bg-white border border-orange-100/80 rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
            Total Records
          </p>
          <h2 className="text-2xl font-bold text-neutral-900">{expenses.length} Entries</h2>
        </div>
        <div className="bg-white border border-orange-100/80 rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
            Primary Categories
          </p>
          <h2 className="text-lg font-bold text-neutral-900 leading-snug">
            Utilities, Maintenance, Rent & General
          </h2>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex items-center justify-between gap-4 bg-white border border-orange-100/80 p-4 rounded-2xl shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-3 text-neutral-400" size={18} />
          <input
            type="text"
            placeholder="Search expense title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-orange-50/30 border border-orange-100 rounded-xl pl-11 pr-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 transition-all"
          />
        </div>

        <div className="flex gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                selectedCategory === cat
                  ? "bg-[#E65100] text-white shadow-sm shadow-orange-500/20"
                  : "bg-orange-50/50 text-neutral-600 border border-orange-100 hover:bg-orange-100/50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Expenses Table Card */}
      {/* CHANGES APPLIED HERE: Added overflow-y-auto and loading/empty states for MongoDB records */}
      <div className="bg-white border border-orange-100/80 rounded-3xl overflow-y-auto shadow-sm flex-1">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-orange-50/40 border-b border-orange-100 text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                <th className="py-4 px-6">Expense Title</th>
                <th className="py-4 px-6">Category</th>
                <th className="py-4 px-6">Date</th>
                <th className="py-4 px-6">Added By</th>
                <th className="py-4 px-6">Amount</th>
                <th className="py-4 px-6 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-50 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400 font-medium">
                    Loading expenses from MongoDB...
                  </td>
                </tr>
              ) : filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400 font-medium">
                    No expenses recorded yet. Click &quot;Add New Expense&quot; to add one.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((item) => (
                  <tr key={item.id} className="hover:bg-orange-50/20 transition-all">
                    <td className="py-4 px-6 font-bold text-neutral-900 flex items-center gap-2.5">
                      <div className="p-2 bg-orange-50 text-[#E65100] rounded-xl">
                        <Receipt size={14} />
                      </div>
                      {item.title}
                    </td>
                    <td className="py-4 px-6 font-medium text-neutral-600">
                      <span className="bg-orange-50 text-[#E65100] border border-orange-200/50 px-2.5 py-1 rounded-lg font-bold text-[11px]">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-neutral-500 font-medium flex items-center gap-1.5 pt-5">
                      <Calendar size={13} />
                      {item.date}
                    </td>
                    <td className="py-4 px-6 font-semibold text-neutral-700">{item.addedBy}</td>
                    <td className="py-4 px-6 font-bold text-[#E65100]">
                      Rs. {Number(item.amount).toLocaleString()}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Edit Expense"
                          className="p-2 bg-orange-50 text-[#E65100] hover:bg-orange-100 rounded-xl transition-all inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(item.id)}
                          title="Delete Expense"
                          className="p-2 bg-red-50 text-red-500 hover:bg-red-100 rounded-xl transition-all inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 size={14} />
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

      {/* Add / Edit Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-orange-100 rounded-3xl max-w-sm w-full p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => {
                setShowExpenseModal(false);
                resetForm();
              }}
              className="absolute right-4 top-4 text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="text-base font-bold text-neutral-900 mb-4">
              {editingId !== null ? "Edit Expense" : "Add New Expense"}
            </h3>
            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">Expense Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Generator Fuel"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 cursor-pointer"
                  >
                    <option value="Utilities">Utilities</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Rent">Rent</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">Amount (Rs.)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 1500"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">Date</label>
                  <input
                    type="text"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">Added By</label>
                  <input
                    type="text"
                    value={addedBy}
                    onChange={(e) => setAddedBy(e.target.value)}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                  />
                </div>
              </div>

              {/* CHANGES APPLIED HERE: Disabled submit button while saving to MongoDB */}
              <button
                type="submit"
                disabled={saving}
                className="w-full bg-[#E65100] hover:bg-[#d84800] disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition-all cursor-pointer"
              >
                {saving ? "Saving to MongoDB..." : editingId !== null ? "Update Expense" : "Save Expense"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}