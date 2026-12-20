"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Minus, X, Calendar } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

type ProductItem = {
  id: string;
  name: string;
  sku: string;
  category: string;
  cost: number;
  price: number;
  stock: number;
};

type CartItem = {
  id: string;
  name: string;
  cost: number;
  price: number;
  quantity: number;
};

type HeldSale = {
  id: string;
  customer: string;
  cart: CartItem[];
  savedAt: string;
};

type CustomerOption = {
  id?: string;
  label: string;
  cleanName: string;
  phone: string;
  isKhata: boolean;
};

const POS_SELECTED_CUSTOMER_KEY = "gearx_pos_selected_customer";
const POS_HELD_SALES_KEY = "gearx_pos_held_sales";
const POS_ACTIVE_CART_KEY = "gearx_pos_active_cart";

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function cleanCustomerNameOnly(raw: string): string {
  return (
    (raw || "Walk-in Customer")
      .replace(/\s*\((Khata|Credit|Cash)\)\s*/gi, "")
      .split("·")[0]
      .trim() || "Walk-in Customer"
  );
}

function buildKhataLabel(cleanName: string, phone: string): string {
  const trimmedPhone = (phone || "").trim();
  return trimmedPhone ? `${cleanName} · ${trimmedPhone} (Khata)` : `${cleanName} (Khata)`;
}

function isFullPageReload(): boolean {
  try {
    if (typeof window === "undefined") return false;
    const navEntries = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (navEntries && navEntries.length > 0 && navEntries[0].type === "reload") {
      return true;
    }
    const legacyPerf = (performance as any)?.navigation;
    if (legacyPerf && legacyPerf.type === 1) {
      return true;
    }
  } catch {
    // Ignore performance API errors
  }
  return false;
}

export default function POSPage() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Parts");
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);

  const [billDate, setBillDate] = useState<string>("");
  const [todayIso, setTodayIso] = useState<string>("");

  const [customerOptions, setCustomerOptions] = useState<CustomerOption[]>([
    { label: "Walk-in Customer", cleanName: "Walk-in Customer", phone: "", isKhata: false },
  ]);
  const [selectedCustomer, setSelectedCustomer] = useState("Walk-in Customer");
  const [paymentMode, setPaymentMode] = useState<"Cash" | "Credit">("Cash");

  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [isKhataCustomer, setIsKhataCustomer] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartReady, setIsCartReady] = useState(false);

  const [heldSales, setHeldSales] = useState<HeldSale[]>([]);
  const [showHeldModal, setShowHeldModal] = useState(false);

  // Fetch live inventory products from MongoDB
  const fetchProductsFromMongo = useCallback(async () => {
    try {
      setLoadingProducts(true);
      const res = await fetch(`${API_URL}/inventory/products`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const mapped: ProductItem[] = json.data.map((p: any) => ({
          id: p._id,
          name: p.name || "Unnamed Part",
          sku: p.sku || "N/A",
          category: p.categoryName || p.category?.name || "General",
          cost: Number(p.cost) || 0,
          price: Number(p.price) || 0,
          stock: Number(p.stock) || 0,
        }));
        setProducts(mapped);
        //* FIX: remove cart items whose product was deleted from MongoDB
        const liveIds = new Set(mapped.map((p) => String(p.id)));
        setCart((prev) => {
          const removed = prev.filter((item) => !liveIds.has(String(item.id)));
          if (removed.length === 0) return prev;
          console.warn(`Removed from cart: ${removed.map((i) => i.name).join(", ")}`);
          return prev.filter((item) => liveIds.has(String(item.id)));
        });
      }
    } catch (err) {
      console.error("Failed to fetch POS products from MongoDB:", err);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  // Fetch live customers from MongoDB (/api/setup/customers)
  const fetchCustomersFromMongo = useCallback(async () => {
    try {
      const baseOptions: CustomerOption[] = [
        { label: "Walk-in Customer", cleanName: "Walk-in Customer", phone: "", isKhata: false },
      ];
      const seenKeys = new Set<string>(["walk-in customer"]);

      const res = await fetch(`${API_URL}/setup/customers`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        json.data.forEach((c: any) => {
          const cleanName = cleanCustomerNameOnly(String(c?.name || ""));
          if (!cleanName || cleanName.toLowerCase() === "walk-in customer") return;
          const key = cleanName.toLowerCase();
          if (seenKeys.has(key)) return;
          seenKeys.add(key);

          const phone = String(c?.phone || "").trim();
          const isKhata = Boolean(c?.isKhata);
          baseOptions.push({
            id: c._id,
            label: isKhata
              ? buildKhataLabel(cleanName, phone)
              : phone
              ? `${cleanName} · ${phone}`
              : cleanName,
            cleanName,
            phone,
            isKhata,
          });
        });
      }

      setCustomerOptions(baseOptions);

      const savedSelected = localStorage.getItem(POS_SELECTED_CUSTOMER_KEY);
      if (savedSelected) {
        const savedClean = cleanCustomerNameOnly(savedSelected).toLowerCase();
        const matchedOpt =
          baseOptions.find((o) => o.label === savedSelected) ||
          baseOptions.find((o) => o.cleanName.toLowerCase() === savedClean);
        if (matchedOpt) {
          setSelectedCustomer(matchedOpt.label);
        }
      }
    } catch (err) {
      console.error("Failed to fetch customers from MongoDB:", err);
    }
  }, []);

  useEffect(() => {
    const currentDayIso = getTodayIsoDate();
    setTodayIso(currentDayIso);
    setBillDate((prev) => prev || currentDayIso);

    fetchProductsFromMongo();
    fetchCustomersFromMongo();

    try {
      const savedHeld = JSON.parse(localStorage.getItem(POS_HELD_SALES_KEY) || "[]");
      if (Array.isArray(savedHeld)) {
        setHeldSales(savedHeld);
      }
    } catch {
      // Ignore storage errors
    }

    const reloaded = isFullPageReload();
    let activeCartItems: CartItem[] = [];

    try {
      if (reloaded) {
        localStorage.removeItem(POS_ACTIVE_CART_KEY);
        activeCartItems = [];
      } else {
        const savedCart = JSON.parse(localStorage.getItem(POS_ACTIVE_CART_KEY) || "[]");
        if (Array.isArray(savedCart)) {
          activeCartItems = savedCart;
        }
      }
    } catch {
      activeCartItems = [];
    }

    setCart(activeCartItems);
    setIsCartReady(true);

    const handleInvSync = () => fetchProductsFromMongo();
    const handleCustSync = () => fetchCustomersFromMongo();
    window.addEventListener("gearx_inventory_updated", handleInvSync);
    window.addEventListener("gearx_customers_updated", handleCustSync);
    return () => {
      window.removeEventListener("gearx_inventory_updated", handleInvSync);
      window.removeEventListener("gearx_customers_updated", handleCustSync);
    };
  }, [fetchProductsFromMongo, fetchCustomersFromMongo]);

  useEffect(() => {
    if (!isCartReady) return;
    try {
      localStorage.setItem(POS_ACTIVE_CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart, isCartReady]);

  useEffect(() => {
    try {
      localStorage.setItem(POS_SELECTED_CUSTOMER_KEY, selectedCustomer);
    } catch {
      // Ignore storage errors
    }
  }, [selectedCustomer]);

  useEffect(() => {
    try {
      localStorage.setItem(POS_HELD_SALES_KEY, JSON.stringify(heldSales));
    } catch {
      // Ignore storage errors
    }
  }, [heldSales]);

  const categories = ["All Parts", "Engine", "Brakes", "Oils", "Chain & Sprocket", "Electrical"];

  // Compute remaining stock taking active cart quantities into account (MongoDB deducts on checkout)
  const getAvailableStock = (product: ProductItem) => {
    const inCart = cart.find((c) => c.id === product.id)?.quantity || 0;
    return Math.max(0, product.stock - inCart);
  };

  const addToCart = (product: ProductItem) => {
    if (getAvailableStock(product) <= 0) return;

    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          cost: product.cost,
          price: product.price,
          quantity: 1,
        },
      ];
    });
  };

  const updateQuantity = (id: string, delta: number) => {
    const targetItem = cart.find((c) => c.id === id);
    if (!targetItem) return;

    if (delta > 0) {
      const prod = products.find((p) => p.id === id);
      if (!prod || getAvailableStock(prod) <= 0) return;
      setCart((prev) =>
        prev.map((item) => (item.id === id ? { ...item, quantity: item.quantity + 1 } : item))
      );
    } else if (delta < 0) {
      setCart((prev) =>
        prev
          .map((item) => (item.id === id ? { ...item, quantity: item.quantity - 1 } : item))
          .filter((item) => item.quantity > 0)
      );
    }
  };

  //* FIX: picking a customer sets the payment mode automatically
  // khata customer -> Credit, walk-in / normal customer -> Cash (cashier can still switch manually)
  const handleSelectCustomer = (label: string) => {
    setSelectedCustomer(label);
    const opt = customerOptions.find((o) => o.label === label);
    setPaymentMode(opt?.isKhata ? "Credit" : "Cash");
  };

  const handleRemoveCartItem = (item: CartItem) => {
    setCart((prev) => prev.filter((c) => c.id !== item.id));
  };

  const handleClearCart = () => {
    if (cart.length === 0) return;
    setCart([]);
  };

  // '+' button handler: save new customer directly to MongoDB (/api/setup/customers)
  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = cleanCustomerNameOnly(newCustomerName);
    if (!trimmedName) return;
    const trimmedPhone = newCustomerPhone.trim();

    try {
      const res = await fetch(`${API_URL}/setup/customers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone || "0300-0000000",
          isKhata: isKhataCustomer,
        }),
      });
      const json = await res.json();

      //* FIX: don't add the customer to the dropdown if MongoDB rejected it
      if (!json.success) {
        alert(json.message || "Failed to save customer.");
        return;
      }

      const label = isKhataCustomer
        ? buildKhataLabel(trimmedName, trimmedPhone)
        : trimmedPhone
        ? `${trimmedName} · ${trimmedPhone}`
        : trimmedName;

      const createdId = json?.data?._id;
      const newOption: CustomerOption = {
        id: createdId,
        label,
        cleanName: trimmedName,
        phone: trimmedPhone || "0300-0000000",
        isKhata: isKhataCustomer,
      };

      setCustomerOptions((prev) =>
        prev.some((o) => o.cleanName.toLowerCase() === trimmedName.toLowerCase())
          ? prev.map((o) =>
              o.cleanName.toLowerCase() === trimmedName.toLowerCase() ? newOption : o
            )
          : [...prev, newOption]
      );
      setSelectedCustomer(label);
      //* FIX: new normal customer -> Cash, new khata customer -> Credit
      setPaymentMode(isKhataCustomer ? "Credit" : "Cash");
      window.dispatchEvent(new Event("gearx_customers_updated"));
    } catch (err) {
      console.error("Failed to save customer to MongoDB:", err);
      alert("Network error: Make sure GearX_Backend is running on port 5000.");
    }

    setNewCustomerName("");
    setNewCustomerPhone("");
    setIsKhataCustomer(true);
    setShowAddCustomerModal(false);
  };

  const handleHoldSale = () => {
    if (cart.length === 0) return;
    const newHeld: HeldSale = {
      id: "HOLD-" + Math.floor(100 + Math.random() * 900),
      customer: selectedCustomer,
      cart: [...cart],
      savedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setHeldSales((prev) => [newHeld, ...prev]);
    setCart([]);
    setSelectedCustomer("Walk-in Customer");
  };

  //* CHANGES APPLIED HERE: Cap resumed held-sale quantities to live MongoDB stock & skip out-of-stock parts
  const handleResumeHeldSale = (heldId: string) => {
    const target = heldSales.find((h) => h.id === heldId);
    if (!target) return;
    const adjustedCart = target.cart
      .map((item) => {
        const liveProd = products.find((p) => p.id === item.id);
        if (!liveProd || liveProd.stock <= 0) return null;
        return { ...item, quantity: Math.min(item.quantity, liveProd.stock) };
      })
      .filter((item): item is CartItem => item !== null);

    setCart(adjustedCart);
    handleSelectCustomer(target.customer); //* FIX: resumed sale gets the right Cash/Credit mode too
    setHeldSales((prev) => prev.filter((h) => h.id !== heldId));
    setShowHeldModal(false);
  };

  // Calculations
  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const discount = 0;
  const tax = Math.round(subtotal * 0.18); // 18% GST
  const grandTotal = subtotal - discount + tax;

  // Checkout: POST /api/sales -> creates Sale, SalesItems, PaymentHistory, CustomerLedger (if Credit) & deducts Product stock in MongoDB
  const handleCheckout = async () => {
    if (cart.length === 0 || checkingOut) return;
    setCheckingOut(true);

    const invId = "INV-" + Math.floor(1000 + Math.random() * 9000);
    const matchedCust = customerOptions.find((o) => o.label === selectedCustomer);
    const cleanCustName = cleanCustomerNameOnly(matchedCust?.cleanName || selectedCustomer);
    const effectivePayment: "Cash" | "Credit" = paymentMode;

    //* FIX: a Credit (khata) sale must have a real customer, otherwise the udhar is never tracked
    if (effectivePayment === "Credit" && cleanCustName.toLowerCase() === "walk-in customer") {
      alert("Please select or add a Khata customer for a Credit sale.");
      setCheckingOut(false);
      return;
    }
    const customerDisplay = `${cleanCustName} (${effectivePayment})`;

    const effectiveIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(billDate)
      ? billDate
      : getTodayIsoDate();
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const formattedCreatedAt = `${effectiveIsoDate} ${timeLabel}`;

    const apiPayload = {
      invoiceId: invId,
      customer: matchedCust?.id,
      customerName: cleanCustName,
      items: cart.map((i) => ({
        product: i.id,
        name: i.name,
        cost: i.cost,
        price: i.price,
        quantity: i.quantity,
      })),
      subtotal,
      discount,
      tax,
      totalAmount: grandTotal,
      grandTotal,
      paymentMethod: effectivePayment,
      amountPaid: effectivePayment === "Cash" ? grandTotal : 0,
      billDate: effectiveIsoDate,
      createdAtLabel: formattedCreatedAt,
    };

    try {
      const res = await fetch(`${API_URL}/sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiPayload),
      });
      const json = await res.json();

      if (!json.success) {
        alert(json.message || "Failed to save sale in MongoDB.");
        setCheckingOut(false);
        return;
      }

      //* FIX: backend may change the invoice number if the random one was already used
      const finalInvId: string = json.sale?.invoiceId || invId;

      const saleRecordForReceipt = {
        id: finalInvId,
        mongoId: json.sale?._id,
        customer: customerDisplay,
        customerName: cleanCustName,
        customerPhone: matchedCust?.phone || "0300-0000000",
        items: cart.map((i) => ({ ...i })),
        subtotal,
        discount,
        tax,
        grandTotal,
        paymentMethod: effectivePayment,
        createdAt: formattedCreatedAt,
        billDate: effectiveIsoDate,
      };

      localStorage.setItem("gearx_last_invoice", JSON.stringify(saleRecordForReceipt));
      localStorage.removeItem(POS_ACTIVE_CART_KEY);
      setCart([]);

      window.dispatchEvent(new Event("gearx_inventory_updated"));
      window.dispatchEvent(new Event("gearx_customers_updated"));

      router.push(`/receipt/${finalInvId}`);
    } catch (err) {
      console.error("Checkout API error:", err);
      alert("Network error: Make sure GearX_Backend is running on port 5000.");
    } finally {
      setCheckingOut(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory =
      selectedCategory === "All Parts" ||
      p.category.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="flex gap-8 h-[calc(100vh-4rem)]">
      {/* Left Main Section: Search, Categories & Products */}
      <div className="flex-1 flex flex-col gap-6 min-h-0">
        {/* Search Bar */}
        <div className="relative shrink-0">
          <Search className="absolute left-4 top-3.5 text-neutral-400" size={20} />
          <input
            type="text"
            placeholder="Search part by name, SKU or scan barcode"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-orange-100/80 rounded-2xl pl-12 pr-4 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 shadow-sm transition-all"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-2.5 overflow-x-auto pb-1 shrink-0">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-5 py-2.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shadow-sm cursor-pointer ${
                selectedCategory === cat
                  ? "bg-[#E65100] text-white shadow-orange-500/20"
                  : "bg-white text-neutral-600 border border-orange-100 hover:bg-orange-50/50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-3 gap-4 overflow-y-auto pr-2 flex-1 content-start">
          {loadingProducts ? (
            <div className="col-span-3 flex items-center justify-center text-xs font-semibold text-neutral-400">
              Loading spare parts from MongoDB...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="col-span-3 flex items-center justify-center text-xs font-semibold text-neutral-400">
              No matching spare parts found.
            </div>
          ) : (
            filteredProducts.map((product) => {
              const available = getAvailableStock(product);
              return (
                <div
                  key={product.id}
                  className="bg-white border border-orange-100/80 rounded-2xl p-4 flex flex-col justify-between shadow-sm hover:shadow-md transition-all"
                >
                  <div>
                    <h3 className="font-bold text-neutral-900 text-sm mb-1">{product.name}</h3>
                    <p className="text-[11px] text-neutral-400 font-medium mb-3">{product.sku}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-[#E65100] font-bold text-base">
                        Rs. {product.price.toLocaleString()}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          available <= 5
                            ? "text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md"
                            : "text-neutral-500"
                        }`}
                      >
                        {available <= 5 ? `Low: ${available} left` : `In stock: ${available}`}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => addToCart(product)}
                    disabled={available <= 0}
                    className="mt-4 w-full border border-[#E65100] text-[#E65100] hover:bg-[#E65100] hover:text-white disabled:opacity-40 disabled:pointer-events-none py-2 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                  >
                    {available <= 0 ? "Out of stock" : "Add to cart"}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Cart Section */}
      <div className="w-96 bg-white border border-orange-100/80 rounded-3xl p-6 flex flex-col justify-between shadow-sm min-h-0">
        <div className="flex-1 flex flex-col min-h-0">
          {/* Customer Selector Header */}
          <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-orange-100">
            <select
              value={selectedCustomer}
              onChange={(e) => handleSelectCustomer(e.target.value)}
              className="bg-orange-50/60 border border-orange-200/60 rounded-xl px-3 py-2 text-xs font-bold text-neutral-800 focus:outline-none cursor-pointer flex-1 truncate"
            >
              {customerOptions.map((cust) => (
                <option key={cust.label} value={cust.label}>
                  {cust.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowAddCustomerModal(true)}
              className="bg-orange-100 text-[#E65100] p-2 rounded-xl hover:bg-orange-200 transition-all cursor-pointer shrink-0"
              title="Add Customer"
            >
              <Plus size={16} />
            </button>
          </div>

          {/* Bill Date Selector */}
          <div className="flex items-center justify-between gap-2 mb-3 bg-orange-50/40 border border-orange-100 rounded-xl px-3 py-2">
            <label
              htmlFor="pos-bill-date"
              className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-600 cursor-pointer"
            >
              <Calendar size={13} className="text-[#E65100]" />
              <span>Bill Date</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="pos-bill-date"
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="bg-white border border-orange-200/70 rounded-lg px-2 py-1 text-[11px] font-bold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 cursor-pointer"
              />
              {billDate && todayIso && billDate !== todayIso && (
                <button
                  type="button"
                  onClick={() => setBillDate(todayIso)}
                  className="text-[10px] font-bold text-[#E65100] hover:underline cursor-pointer"
                  title="Reset to Today"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {/* Payment Mode Toggle (Cash vs Credit / Udhar) */}
          <div className="grid grid-cols-2 gap-2 mb-4">
            <button
              type="button"
              onClick={() => setPaymentMode("Cash")}
              className={`py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                paymentMode === "Cash"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                  : "bg-white text-neutral-500 border-orange-100 hover:bg-orange-50/40"
              }`}
            >
              Cash Sale
            </button>
            <button
              type="button"
              onClick={() => setPaymentMode("Credit")}
              className={`py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                paymentMode === "Credit"
                  ? "bg-amber-50 text-amber-700 border-amber-300"
                  : "bg-white text-neutral-500 border-orange-100 hover:bg-orange-50/40"
              }`}
            >
              Credit (Khata)
            </button>
          </div>

          {/* Cart Header */}
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-neutral-900 text-sm">Current Sale</h2>
              {heldSales.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHeldModal(true)}
                  className="bg-amber-100 text-amber-700 hover:bg-amber-200 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                >
                  Held ({heldSales.length})
                </button>
              )}
            </div>
            <span className="text-xs text-neutral-500 font-medium">
              {cart.reduce((a, b) => a + b.quantity, 0)} items
            </span>
          </div>

          {/* Cart Items List */}
          <div className="space-y-3 flex-1 min-h-0 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div
                key={item.id}
                className="bg-orange-50/30 border border-orange-100/60 rounded-2xl p-3 relative"
              >
                <button
                  onClick={() => handleRemoveCartItem(item)}
                  className="absolute right-3 top-3 text-neutral-400 hover:text-red-500 cursor-pointer"
                >
                  <X size={14} />
                </button>
                <p className="font-bold text-xs text-neutral-900 mb-1">{item.name}</p>
                <p className="text-[11px] text-neutral-500 mb-2">Rs. {item.price} each</p>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 bg-white border border-orange-200 rounded-lg px-2 py-1">
                    <button
                      onClick={() => updateQuantity(item.id, -1)}
                      className="text-neutral-500 hover:text-neutral-800 cursor-pointer"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="text-xs font-bold w-4 text-center">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, 1)}
                      className="text-neutral-500 hover:text-neutral-800 cursor-pointer"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <span className="font-bold text-xs text-[#E65100]">
                    Rs. {(item.price * item.quantity).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Totals and Checkout Button */}
        <div className="border-t border-orange-100 pt-4 space-y-2 mt-4 shrink-0">
          <div className="flex justify-between text-xs text-neutral-500">
            <span>Subtotal</span>
            <span className="font-semibold text-neutral-800">Rs. {subtotal.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-xs text-neutral-500">
            <span>Discount</span>
            <span className="font-semibold text-neutral-800">Rs. {discount}</span>
          </div>
          <div className="flex justify-between text-xs text-neutral-500">
            <span>GST (18%)</span>
            <span className="font-semibold text-neutral-800">Rs. {tax.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-neutral-900 pt-2 border-t border-orange-100">
            <span>Grand Total</span>
            <span className="text-[#E65100]">Rs. {grandTotal.toLocaleString()}</span>
          </div>

          <button
            onClick={handleCheckout}
            disabled={cart.length === 0 || checkingOut}
            className="w-full bg-[#E65100] hover:bg-[#d84800] disabled:opacity-50 text-white py-3.5 rounded-2xl font-bold text-sm shadow-md shadow-orange-500/20 transition-all mt-3 flex items-center justify-center cursor-pointer"
          >
            {checkingOut
              ? "SAVING TO MONGODB..."
              : paymentMode === "Credit"
              ? "SAVE CREDIT / PRINT INVOICE"
              : "PAY CASH / PRINT INVOICE"}
          </button>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={handleHoldSale}
              className="border border-orange-200 text-neutral-700 hover:bg-orange-50 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Hold Sale
            </button>
            <button
              type="button"
              onClick={handleClearCart}
              className="border border-orange-200 text-neutral-700 hover:bg-orange-50 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Clear Cart
            </button>
          </div>
        </div>
      </div>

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
            <h3 className="text-base font-bold text-neutral-900 mb-4">Add Customer / Mechanic</h3>
            <form onSubmit={handleAddCustomer} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ali Autos"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">Phone (Optional)</label>
                <input
                  type="text"
                  placeholder="0300-1234567"
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  className="w-full bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isKhataCustomer}
                  onChange={(e) => setIsKhataCustomer(e.target.checked)}
                  className="accent-[#E65100]"
                />
                <span>Mark as Khata Customer</span>
              </label>
              <button
                type="submit"
                className="w-full bg-[#E65100] hover:bg-[#d84800] text-white py-2.5 rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition-all cursor-pointer"
              >
                Save Customer
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Held Sales Modal */}
      {showHeldModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-orange-100 rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowHeldModal(false)}
              className="absolute right-4 top-4 text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X size={18} />
            </button>
            <h3 className="text-base font-bold text-neutral-900 mb-4">Held Sales ({heldSales.length})</h3>
            <div className="space-y-3 max-h-72 overflow-y-auto">
              {heldSales.map((held) => {
                const heldSub = held.cart.reduce((acc, i) => acc + i.price * i.quantity, 0);
                const heldTotal = heldSub + Math.round(heldSub * 0.18);
                return (
                  <div
                    key={held.id}
                    className="bg-orange-50/40 border border-orange-100 rounded-2xl p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-neutral-900">
                        {held.id} · {held.customer}
                      </p>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {held.cart.reduce((a, b) => a + b.quantity, 0)} items · Rs. {heldTotal.toLocaleString()} · {held.savedAt}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResumeHeldSale(held.id)}
                      className="bg-[#E65100] hover:bg-[#d84800] text-white px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Resume
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}