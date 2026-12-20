"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Printer, ArrowLeft } from "lucide-react";
import Link from "next/link";

//* CHANGES APPLIED HERE: Added backend API_URL to fetch live receipt data from MongoDB instead of localStorage
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

type ReceiptItem = {
  id: number | string;
  name: string;
  price: number;
  quantity: number;
};

type ReceiptSale = {
  id: string;
  customer: string;
  customerName?: string;
  items: ReceiptItem[];
  subtotal: number;
  discount?: number;
  tax: number;
  grandTotal: number;
  paymentMethod?: "Cash" | "Credit" | string;
  createdAt?: string;
};

const FALLBACK_RECEIPT: ReceiptSale = {
  id: "INV-0108",
  customer: "Walk-in Customer",
  customerName: "Walk-in Customer",
  items: [
    { id: 1, name: "NGK Spark Plug", price: 850, quantity: 2 },
    { id: 2, name: "Honda Brake Pads", price: 1200, quantity: 1 },
  ],
  subtotal: 2900,
  tax: 522,
  grandTotal: 3422,
  paymentMethod: "Cash",
  createdAt: "16 Nov 2026, 02:30 PM",
};

function cleanCustomerNameOnly(raw: string): string {
  return (
    (raw || "Walk-in Customer")
      .replace(/\s*\(Khata\)\s*/gi, "")
      .replace(/\s*\((Cash|Credit)\)\s*/gi, "")
      .split("·")[0]
      .trim() || "Walk-in Customer"
  );
}

function extractReceiptIdFromLocation(): string {
  if (typeof window === "undefined") return FALLBACK_RECEIPT.id;
  const segments = window.location.pathname.split("/").filter(Boolean);
  return decodeURIComponent(segments[segments.length - 1] || "") || FALLBACK_RECEIPT.id;
}

export default function ReceiptPage() {
  const [urlId, setUrlId] = useState<string>(FALLBACK_RECEIPT.id);
  const [sale, setSale] = useState<ReceiptSale>(FALLBACK_RECEIPT);
  //* CHANGES APPLIED HERE: Added loading state while fetching receipt from MongoDB
  const [loading, setLoading] = useState<boolean>(true);
  //* FIX (Bug 1): track when the invoice does not exist in MongoDB
  const [notFound, setNotFound] = useState<boolean>(false);

  //* CHANGES APPLIED HERE: Fetch live invoice by invoiceId or _id from MongoDB (GET /api/sales) instead of localStorage
  const loadReceiptData = useCallback(async (targetId: string) => {
    try {
      setLoading(true);
      setNotFound(false);
      const res = await fetch(`${API_URL}/sales`);
      const json = await res.json();

      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const matched =
          json.data.find(
            (s: any) =>
              String(s.invoiceId) === String(targetId) ||
              String(s._id) === String(targetId)
          ); //* FIX (Bug 1): removed "|| json.data[0]" so a deleted invoice never shows another sale

        if (matched) {
          const customerName =
            matched.customer?.name || matched.customerName || "Walk-in Customer";

          const mappedItems: ReceiptItem[] = Array.isArray(matched.items)
            ? matched.items.map((it: any, idx: number) => ({
                id: it.product || it._id || idx,
                name: it.name || "Spare Part",
                price: Number(it.price) || 0,
                quantity: Number(it.quantity) || 1,
              }))
            : [];

          const formattedDate =
            matched.createdAtLabel ||
            (matched.createdAt
              ? new Date(matched.createdAt).toLocaleString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : FALLBACK_RECEIPT.createdAt);

          setSale({
            id: matched.invoiceId || targetId,
            customer: customerName,
            customerName,
            items: mappedItems,
            subtotal: Number(matched.subtotal ?? matched.grandTotal ?? matched.totalAmount) || 0,
            discount: Number(matched.discount) || 0,
            tax: Number(matched.tax) || 0,
            grandTotal: Number(matched.grandTotal ?? matched.totalAmount) || 0,
            paymentMethod: matched.paymentMethod || "Cash",
            createdAt: formattedDate,
          });
          return;
        }
      }

      //* FIX (Bug 1): invoice not in MongoDB -> show "not found" instead of dummy data
      setNotFound(true);
    } catch (err) {
      console.error("Failed to fetch receipt from MongoDB:", err);
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncFromUrl = () => {
      const currentId = extractReceiptIdFromLocation();
      setUrlId(currentId);
      loadReceiptData(currentId);
    };

    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
    };
  }, [loadReceiptData]);

  //* FIX: print on an 80mm-wide paper exactly as long as the receipt (like a real thermal roll),
  // instead of a big A4 page with the receipt floating in the middle
  const receiptRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const setReceiptPageSize = () => {
      const el = receiptRef.current;
      if (!el) return;
      const heightMm = Math.ceil((el.scrollHeight * 25.4) / 96) + 2;
      let styleTag = document.getElementById("receipt-page-size");
      if (!styleTag) {
        styleTag = document.createElement("style");
        styleTag.id = "receipt-page-size";
        document.head.appendChild(styleTag);
      }
      styleTag.textContent = `@page { size: 80mm ${heightMm}mm; margin: 0; }`;
    };
    // also covers Ctrl+P, not only the Print button
    window.addEventListener("beforeprint", setReceiptPageSize);
    return () => {
      window.removeEventListener("beforeprint", setReceiptPageSize);
      document.getElementById("receipt-page-size")?.remove();
    };
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const displayId = sale.id || urlId;
  const baseCustName = cleanCustomerNameOnly(sale.customerName || sale.customer);
  const modeLabel: "Cash" | "Credit" =
    sale.paymentMethod === "Credit" || String(sale.customer || "").includes("(Khata)")
      ? "Credit"
      : "Cash";
  const customerWithMode = `${baseCustName} (${modeLabel})`;

  //* CHANGES APPLIED HERE: Compute Paid vs Balance Due based on Cash vs Credit mode
  const isCreditSale = modeLabel === "Credit";

  //* FIX (Bug 1): never mix dummy items into a real receipt
  const itemsList = Array.isArray(sale.items) ? sale.items : [];
  const computedSubtotal =
    typeof sale.subtotal === "number"
      ? sale.subtotal
      : itemsList.reduce((sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 0), 0);
  const computedTax =
    typeof sale.tax === "number" ? sale.tax : Math.round(computedSubtotal * 0.18);
  const computedGrandTotal =
    typeof sale.grandTotal === "number"
      ? sale.grandTotal
      : computedSubtotal - Number(sale.discount || 0) + computedTax;

  //* FIX (Bug 1): "not found" screen for deleted / wrong invoice IDs
  if (!loading && notFound) {
    return (
      <div className="min-h-screen bg-neutral-100 flex flex-col items-center justify-center p-4 gap-4">
        <p className="text-lg font-semibold text-neutral-800">Invoice {urlId} not found</p>
        <p className="text-sm text-neutral-500">It may have been deleted from the database.</p>
        <Link href="/sales" className="flex items-center gap-2 text-orange-600 font-medium">
          <ArrowLeft size={16} /> Back to Sales
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-100 flex flex-col items-center justify-center p-4 print:bg-white print:p-0 print:min-h-0 print:block">
      {/* Top Action Bar (Hidden on Print) */}
      <div className="mb-4 flex items-center justify-between w-full max-w-[80mm] print:hidden">
        <Link
          href="/pos"
          className="inline-flex items-center gap-2 text-xs font-bold text-neutral-600 bg-white px-3 py-2 rounded-xl shadow-sm border border-neutral-200 hover:bg-orange-50 hover:text-[#E65100] transition-all"
        >
          <ArrowLeft size={14} />
          <span>Back to POS</span>
        </Link>
        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 text-xs font-bold text-white bg-[#E65100] px-4 py-2 rounded-xl shadow-sm hover:bg-orange-700 transition-all cursor-pointer"
        >
          <Printer size={14} />
          <span>Print Receipt</span>
        </button>
      </div>

      {/* 80mm Thermal Receipt Container */}
      <div ref={receiptRef} className="w-[80mm] bg-white text-neutral-900 p-4 font-mono text-[11px] leading-tight shadow-lg rounded-xl print:shadow-none print:rounded-none print:m-0">
        {loading && (
          <p className="text-center text-[10px] text-neutral-400 pb-2 print:hidden">
            Syncing invoice from MongoDB...
          </p>
        )}

        {/* Shop Header */}
        <div className="text-center border-b border-dashed border-neutral-400 pb-3 mb-3">
          <h1 className="text-base font-bold uppercase tracking-wide">Zam Zam Autos</h1>
          <p className="text-[10px] text-neutral-600">Bike Spare Parts & Repairs</p>
          <p className="text-[10px] text-neutral-600">Okara, Pakistan · Ph: 0300-0000000</p>
        </div>

        {/* Invoice Info */}
        <div className="mb-3 border-b border-dashed border-neutral-400 pb-3 space-y-1">
          <div className="flex justify-between">
            <span>Invoice ID:</span>
            <span className="font-bold">{displayId}</span>
          </div>
          <div className="flex justify-between">
            <span>Date:</span>
            <span>{sale.createdAt || FALLBACK_RECEIPT.createdAt}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Customer:</span>
            <span className="font-bold text-right">{customerWithMode}</span>
          </div>
          <div className="flex justify-between">
            <span>Cashier:</span>
            <span>Counter 1 (Cashier)</span>
          </div>
        </div>

        {/* Items Table (Scrollable when many items, full print when printing) */}
        <div className="mb-3 border-b border-dashed border-neutral-400 pb-3">
          <div className="grid grid-cols-12 font-bold border-b border-neutral-800 pb-1 mb-2 text-[10px]">
            <span className="col-span-6">ITEM</span>
            <span className="col-span-2 text-center">QTY</span>
            <span className="col-span-4 text-right">PRICE</span>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 print:max-h-none print:overflow-visible">
            {itemsList.map((item, idx) => {
              const lineTotal = Number(item.price || 0) * Number(item.quantity || 0);
              return (
                <div key={`${item.id}-${idx}`} className="grid grid-cols-12 items-center gap-1">
                  <span className="col-span-6 truncate">{item.name}</span>
                  <span className="col-span-2 text-center">{item.quantity}</span>
                  <span className="col-span-4 text-right">Rs. {lineTotal.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Totals */}
        <div className="mb-4 border-b border-dashed border-neutral-400 pb-3 space-y-1">
          <div className="flex justify-between">
            <span>Subtotal:</span>
            <span>Rs. {computedSubtotal.toLocaleString()}</span>
          </div>
          {Number(sale.discount || 0) > 0 && (
            <div className="flex justify-between">
              <span>Discount:</span>
              <span>- Rs. {Number(sale.discount).toLocaleString()}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>GST (18%):</span>
            <span>Rs. {computedTax.toLocaleString()}</span>
          </div>
          <div className="flex justify-between font-bold text-xs pt-1 border-t border-neutral-300">
            <span>GRAND TOTAL:</span>
            <span>Rs. {computedGrandTotal.toLocaleString()}</span>
          </div>
          {/* CHANGES APPLIED HERE: Explicitly show Payment Mode, Amount Paid, and Khata Balance Due */}
          <div className="flex justify-between text-[10px] text-neutral-600 pt-1">
            <span>Payment Mode:</span>
            <span className="font-bold">{isCreditSale ? "Credit (Khata)" : "Cash"}</span>
          </div>
          <div className="flex justify-between text-[10px] text-neutral-600">
            <span>Amount Paid:</span>
            <span>Rs. {isCreditSale ? "0" : computedGrandTotal.toLocaleString()}</span>
          </div>
          {isCreditSale && (
            <div className="flex justify-between text-[10px] font-bold text-neutral-900">
              <span>Khata Balance Due:</span>
              <span>Rs. {computedGrandTotal.toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center text-[10px] space-y-1 text-neutral-600">
          <p className="font-bold">Thank you for your business!</p>
          <p>Goods once sold will not be returned or exchanged.</p>
          <p className="pt-2 text-[9px] text-neutral-400">Powered by GearX POS System</p>
        </div>
      </div>
    </div>
  );
}