"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  History,
  Users,
  ReceiptText,
  LogOut,
  AlertCircle,
  X,
  Sun,
  Moon,
} from "lucide-react";

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();

  const [mounted, setMounted] = useState(false);
  const [userRole, setUserRole] = useState("Cashier");
  const [userName, setUserName] = useState("Cashier");
  const [showWarning, setShowWarning] = useState(false);
  const [restrictedFeature, setRestrictedFeature] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    setMounted(true);

    const savedTheme =
      (localStorage.getItem("gearx_theme") as "light" | "dark" | null) ||
      (document.documentElement.getAttribute("data-theme") as "light" | "dark" | null) ||
      "light";
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);
  }, []);

  useEffect(() => {
    //* FIX: pages can't be opened without logging in first
    if (!localStorage.getItem("gearx_token") && pathname !== "/login") {
      router.replace("/login");
      return;
    }
    const savedRole = localStorage.getItem("userRole");
    const savedName = localStorage.getItem("username");
    if (savedRole) setUserRole(savedRole);
    if (savedName) setUserName(savedName);
  }, [pathname, router]);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("gearx_theme", nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
  };

  const menuItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, adminOnly: true },
    { name: "POS Terminal", href: "/pos", icon: ShoppingCart, adminOnly: false },
    { name: "Inventory Parts", href: "/inventory", icon: Package, adminOnly: false },
    { name: "Sales History", href: "/sales", icon: History, adminOnly: false },
    { name: "Customers Ledger", href: "/customers", icon: Users, adminOnly: false },
    { name: "Shop Expenses", href: "/expenses", icon: ReceiptText, adminOnly: false },
  ];

  const handleNavClick = (e: React.MouseEvent, item: typeof menuItems[0]) => {
    if (userRole === "Cashier" && item.adminOnly) {
      e.preventDefault();
      setRestrictedFeature(item.name);
      setShowWarning(true);
      return;
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("gearx_token");
    localStorage.removeItem("userRole");
    localStorage.removeItem("username");
    router.push("/login");
  };

  // Prevent rendering role-dependent UI until client-side mount is complete
  if (!mounted || pathname === "/login") {
    return null;
  }

  return (
    <>
      {/* CHANGES APPLIED HERE: Added print:hidden so the left navigation sidebar does not print on receipts */}
      <aside className="w-64 bg-white border-r border-orange-100 flex flex-col justify-between p-6 select-none h-screen sticky top-0 transition-colors print:hidden">
        <div>
          <div className="flex items-center justify-between gap-2 mb-8 px-1">
            <div className="flex items-center gap-3">
              <div className="bg-[#E65100] text-white p-2.5 rounded-2xl shadow-md shadow-orange-500/20">
                <ShoppingCart size={22} />
              </div>
              <div>
                <h1 className="font-bold text-neutral-900 text-sm tracking-tight">Zam Zam Autos</h1>
                <p className="text-[10px] text-neutral-400 font-medium uppercase tracking-wider">Spare Parts POS</p>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle Theme"
              className="p-2 rounded-xl border border-orange-100 bg-orange-50/60 text-neutral-700 hover:text-[#E65100] hover:border-[#E65100]/40 transition-all cursor-pointer"
            >
              {theme === "dark" ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} />}
            </button>
          </div>

          <nav className="space-y-1.5">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              const isRestrictedForCashier = userRole === "Cashier" && item.adminOnly;

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                    isActive
                      ? "bg-[#E65100] text-white shadow-md shadow-orange-500/20"
                      : isRestrictedForCashier
                      ? "text-neutral-400 hover:bg-neutral-50 hover:text-neutral-600"
                      : "text-neutral-600 hover:bg-orange-50/60 hover:text-[#E65100]"
                  }`}
                >
                  <Icon size={18} />
                  <span>{item.name}</span>
                  {userRole === "Admin" && item.adminOnly && (
                    <span className="ml-auto text-[9px] bg-orange-100 text-[#E65100] px-1.5 py-0.5 rounded font-bold">
                      Admin
                    </span>
                  )}
                  {isRestrictedForCashier && (
                    <span className="ml-auto text-[9px] bg-neutral-100 text-neutral-500 px-1.5 py-0.5 rounded font-semibold">
                      Locked
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-orange-100 pt-4 mt-4">
          <div className="flex items-center justify-between bg-orange-50/50 border border-orange-100/60 p-3 rounded-2xl mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#E65100] text-white flex items-center justify-center font-bold text-xs shadow-sm">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <p className="font-bold text-xs text-neutral-900 truncate">{userName}</p>
                <p className="text-[10px] text-[#E65100] font-semibold">{userRole}</p>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 border border-red-200 text-red-600 hover:bg-red-50 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {showWarning && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-200 print:hidden">
          <div className="bg-white border border-orange-100 rounded-3xl max-w-sm w-full p-6 shadow-2xl text-center relative">
            <button
              onClick={() => setShowWarning(false)}
              className="absolute right-4 top-4 text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4 shadow-inner">
              <AlertCircle size={24} />
            </div>

            <h3 className="text-base font-bold text-neutral-900 mb-1">Access Denied!</h3>
            <p className="text-xs text-neutral-500 mb-6 leading-relaxed">
              You are in the <span className="font-bold text-[#E65100]">Cashier</span> role and you have not the access of{" "}
              <span className="font-bold text-neutral-800">{restrictedFeature || "this page"}</span>.
            </p>

            <button
              onClick={() => setShowWarning(false)}
              className="w-full bg-[#E65100] hover:bg-[#d84800] text-white py-3 rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition-all cursor-pointer"
            >
              Got it, Go Back
            </button>
          </div>
        </div>
      )}
    </>
  );
}