"use client";

import { useState, useEffect, useCallback } from "react";
//* CHANGES APPLIED HERE: Removed unused Database icon & 100-item dummy initialInventory array
import { Search, Plus, Edit3, Trash2, AlertCircle, X } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

type InventoryItem = {
  id: string;
  name: string;
  sku: string;
  category: string;
  stock: number;
  cost: number;
  price: number;
  outOfStock: boolean;
  lowStock: boolean;
};

export default function InventoryPage() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("All");

  // Modal state for Add / Edit Product
  const [showModal, setShowModal] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    category: "Engine",
    stock: "",
    cost: "",
    price: "",
  });

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/inventory/products`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const mapped: InventoryItem[] = json.data.map((p: any) => {
          const stockNum = Number(p.stock) || 0;
          return {
            id: p._id,
            name: p.name || "Unnamed Part",
            sku: p.sku || "N/A",
            category: p.categoryName || p.category?.name || "General",
            stock: stockNum,
            cost: Number(p.cost) || 0,
            price: Number(p.price) || 0,
            outOfStock: stockNum <= 0,
            lowStock: stockNum > 0 && stockNum <= 5,
          };
        });
        setInventory(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch products from MongoDB:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    const handleSync = () => fetchProducts();
    window.addEventListener("gearx_inventory_updated", handleSync);
    return () => {
      window.removeEventListener("gearx_inventory_updated", handleSync);
    };
  }, [fetchProducts]);

  const filters = ["All", "Out of Stock", "Low Stock", "Engine", "Brakes", "Oils", "Chain & Sprocket", "Electrical"];
  const categories = ["Engine", "Brakes", "Oils", "Chain & Sprocket", "Electrical"];

  const openAddModal = () => {
    setEditingItemId(null);
    setFormData({
      name: "",
      sku: "",
      category: "Engine",
      stock: "",
      cost: "",
      price: "",
    });
    setShowModal(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItemId(item.id);
    setFormData({
      name: item.name,
      sku: item.sku,
      category: categories.includes(item.category) ? item.category : "Engine",
      stock: String(item.stock),
      cost: String(item.cost),
      price: String(item.price),
    });
    setShowModal(true);
  };

  const handleSavePart = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: formData.name.trim(),
      sku: formData.sku.trim(),
      categoryName: formData.category,
      stock: Number(formData.stock) || 0,
      cost: Number(formData.cost) || 0,
      price: Number(formData.price) || 0,
    };

    try {
      const url =
        editingItemId !== null
          ? `${API_URL}/inventory/products/${editingItemId}`
          : `${API_URL}/inventory/products`;
      const method = editingItemId !== null ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (json.success) {
        await fetchProducts();
        window.dispatchEvent(new Event("gearx_inventory_updated"));
        setShowModal(false);
      } else {
        alert(json.message || "Error saving product to MongoDB");
      }
    } catch (err) {
      console.error("Save product error:", err);
      alert("Network error: Make sure GearX_Backend is running on port 5000.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePart = async (item: InventoryItem) => {
    if (!confirm(`Delete "${item.name}" from MongoDB inventory?`)) return;
    try {
      const res = await fetch(`${API_URL}/inventory/products/${item.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        await fetchProducts();
        window.dispatchEvent(new Event("gearx_inventory_updated"));
      } else {
        //* FIX (Bug 4): tell the user when the delete fails (e.g. product already deleted in DB)
        alert(json.message || "Could not delete this product.");
        await fetchProducts();
      }
    } catch (err) {
      console.error("Delete product error:", err);
      alert("Network error: make sure the backend is running.");
    }
  };

  const filteredInventory = inventory.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category.toLowerCase().includes(searchTerm.toLowerCase());
    if (selectedFilter === "All") return matchesSearch;
    if (selectedFilter === "Out of Stock") return matchesSearch && item.outOfStock;
    if (selectedFilter === "Low Stock") return matchesSearch && item.lowStock;
    return matchesSearch && item.category === selectedFilter;
  });

  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-4rem)]">
      {/* Top Header & Actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Inventory Parts</h1>
          <p className="text-xs text-neutral-500 font-medium mt-0.5">
            {loading ? "Syncing with MongoDB Atlas..." : `${inventory.length} parts synced with MongoDB`}
          </p>
        </div>

        {/* CHANGES APPLIED HERE: Removed Seed 100 Default Parts button; keeping only live Add New Part action */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openAddModal}
            className="bg-[#E65100] hover:bg-[#d84800] text-white px-5 py-3 rounded-2xl font-bold text-xs flex items-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Add New Part</span>
          </button>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex items-center justify-between gap-4 bg-white border border-orange-100/80 p-4 rounded-2xl shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-3 text-neutral-400" size={18} />
          <input
            type="text"
            placeholder="Search name, SKU or barcode"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-orange-50/30 border border-orange-100 rounded-xl pl-11 pr-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 transition-all"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto">
          {filters.map((filter) => (
            <button
              key={filter}
              onClick={() => setSelectedFilter(filter)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                selectedFilter === filter
                  ? "bg-[#E65100] text-white shadow-sm shadow-orange-500/20"
                  : "bg-orange-50/50 text-neutral-600 border border-orange-100 hover:bg-orange-100/50"
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table Card */}
      <div className="bg-white border border-orange-100/80 rounded-3xl overflow-y-auto shadow-sm flex-1">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-orange-50/40 border-b border-orange-100 text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                <th className="py-4 px-6">Part Name</th>
                <th className="py-4 px-6">SKU</th>
                <th className="py-4 px-6">Category</th>
                <th className="py-4 px-6">Stock</th>
                <th className="py-4 px-6">Cost</th>
                <th className="py-4 px-6">Price</th>
                <th className="py-4 px-6 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-50 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-400 font-medium">
                    Loading inventory from MongoDB...
                  </td>
                </tr>
              ) : filteredInventory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-400 font-medium">
                    No matching spare parts found.
                  </td>
                </tr>
              ) : (
                filteredInventory.map((item) => (
                  <tr key={item.id} className="hover:bg-orange-50/20 transition-all">
                    <td className="py-4 px-6 font-bold text-neutral-900">{item.name}</td>
                    <td className="py-4 px-6 font-medium text-neutral-500">{item.sku}</td>
                    <td className="py-4 px-6 text-neutral-600 font-medium">{item.category}</td>
                    <td className="py-4 px-6">
                      {item.outOfStock ? (
                        <span className="inline-flex items-center gap-1.5 bg-red-50 text-red-700 border border-red-200/70 px-2.5 py-1 rounded-lg font-bold text-[11px]">
                          <AlertCircle size={12} />
                          Out of Stock
                        </span>
                      ) : item.lowStock ? (
                        <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 border border-amber-200/60 px-2.5 py-1 rounded-lg font-bold text-[11px]">
                          <AlertCircle size={12} />
                          {item.stock} Low
                        </span>
                      ) : (
                        <span className="font-bold text-neutral-800">{item.stock}</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-neutral-600">Rs. {item.cost.toLocaleString()}</td>
                    <td className="py-4 px-6 font-bold text-[#E65100]">Rs. {item.price.toLocaleString()}</td>
                    <td className="py-4 px-6 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-2 bg-orange-50 text-[#E65100] hover:bg-orange-100 rounded-xl transition-all inline-flex items-center justify-center cursor-pointer"
                          title="Edit Part"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePart(item)}
                          className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl transition-all inline-flex items-center justify-center cursor-pointer"
                          title="Delete Part"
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

      {/* Add / Edit Product Popup Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-orange-100 rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute right-4 top-4 text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="text-base font-bold text-neutral-900 mb-4">
              {editingItemId !== null ? "Edit Spare Part" : "Add New Spare Part"}
            </h3>

            <form onSubmit={handleSavePart} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">Part Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Honda Side Mirror Set"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">SKU</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SM-601 | CG 125"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs font-semibold text-neutral-800 focus:outline-none cursor-pointer"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">Stock</label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="25"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">Cost (Rs.)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="600"
                    value={formData.cost}
                    onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">Price (Rs.)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="800"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-[#E65100] hover:bg-[#d84800] text-white py-2.5 rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition-all cursor-pointer mt-2 disabled:opacity-50"
              >
                {saving ? "Saving..." : editingItemId !== null ? "Update Product" : "Save Product"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}