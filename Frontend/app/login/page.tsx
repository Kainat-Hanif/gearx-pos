"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart, Lock, User, ArrowRight } from "lucide-react";

//* CHANGES APPLIED HERE: Added backend API_URL for real MongoDB + JWT authentication
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"Cashier" | "Admin">("Cashier");
  //* CHANGES APPLIED HERE: Added loading and error states to display backend auth responses
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  //* CHANGES APPLIED HERE: Replaced localStorage-only login with real POST /api/auth/login JWT verification
  const handleLogin = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!username.trim() || !password.trim()) {
      setErrorMsg("Please enter both username and password.");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
          role,
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setErrorMsg(json.message || "Invalid credentials.");
        return;
      }

      // Persist signed JWT token and verified user details from MongoDB
      localStorage.setItem("gearx_token", json.token);
      localStorage.setItem("userRole", json.user.role);
      localStorage.setItem("username", json.user.name);

      if (json.user.role === "Admin") {
        router.push("/dashboard");
      } else {
        router.push("/pos");
      }
    } catch (err) {
      console.error("Login error:", err);
      setErrorMsg("Cannot reach server. Make sure GearX_Backend is running on port 5000.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#FFFBF5] flex items-center justify-center p-4 select-none">
      <div className="max-w-md w-full bg-white border border-orange-100/85 rounded-3xl p-8 shadow-xl shadow-orange-500/5">
        <div className="text-center mb-8">
          <div className="inline-flex bg-[#E65100] text-white p-3 rounded-2xl shadow-md mb-3">
            <ShoppingCart size={32} />
          </div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Welcome to Zam Zam Autos</h1>
          <p className="text-xs text-neutral-500 font-medium mt-1">Bike Spare Parts POS & Inventory System</p>
        </div>

        {/* CHANGES APPLIED HERE: Wrapped form fields in <form onSubmit={handleLogin}> and added error banner */}
        <form onSubmit={handleLogin} className="space-y-5">
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-4 py-3 rounded-xl">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-2">Select Role</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setRole("Cashier");
                  setErrorMsg("");
                }}
                className={`py-3 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  role === "Cashier"
                    ? "bg-[#E65100] text-white border-[#E65100] shadow-md shadow-orange-500/20"
                    : "bg-orange-50/65 text-neutral-700 border-orange-200 hover:bg-orange-100/50"
                }`}
              >
                Cashier
              </button>
              <button
                type="button"
                onClick={() => {
                  setRole("Admin");
                  setErrorMsg("");
                }}
                className={`py-3 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  role === "Admin"
                    ? "bg-[#E65100] text-white border-[#E65100] shadow-md shadow-orange-500/20"
                    : "bg-orange-50/65 text-neutral-700 border-orange-200 hover:bg-orange-100/50"
                }`}
              >
                Admin
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-2">Username</label>
            <div className="relative">
              <User className="absolute left-4 top-3.5 text-neutral-400" size={18} />
              <input
                type="text"
                required
                placeholder={role === "Admin" ? "admin" : "cashier"}
                autoComplete="off"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-orange-50/30 border border-orange-100 rounded-xl pl-11 pr-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 transition-all font-medium text-neutral-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 uppercase tracking-wider mb-2">Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-3.5 text-neutral-400" size={18} />
              <input
                type="password"
                required
                placeholder="••••••••"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-orange-50/30 border border-orange-100 rounded-xl pl-11 pr-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 transition-all font-medium text-neutral-900"
              />
            </div>
          </div>

          {/* CHANGES APPLIED HERE: Changed button to submit with loading state */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#E65100] hover:bg-[#d84800] disabled:opacity-50 text-white py-3.5 rounded-2xl font-bold text-sm shadow-md shadow-orange-500/20 transition-all flex items-center justify-center gap-2 mt-2 cursor-pointer"
          >
            <span>{loading ? "Verifying..." : `Login to ${role === "Admin" ? "Dashboard (Admin)" : "POS (Cashier)"}`}</span>
            <ArrowRight size={16} />
          </button>
        </form>

        <div className="text-center mt-6 pt-6 border-t border-orange-100">
          <p className="text-[11px] text-neutral-400 font-medium">Zam Zam Autos POS v1.0 · Secure Billing System</p>
        </div>
      </div>
    </div>
  );
}