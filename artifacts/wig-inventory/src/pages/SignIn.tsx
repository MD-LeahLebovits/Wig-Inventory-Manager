import React, { useState, useEffect } from "react";
import { Shield, User, ChevronRight, Eye, EyeOff, ArrowLeft, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const ADMIN_PASSWORD = "natureal2024";

type Step = "role" | "admin-password" | "seller-pick";

interface Seller {
  id: string;
  name: string;
}

export default function SignIn() {
  const { login } = useAuth();
  const [step, setStep] = useState<Step>("role");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwError, setPwError] = useState("");
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loadingSellers, setLoadingSellers] = useState(false);
  const [sellerSearch, setSellerSearch] = useState("");

  useEffect(() => {
    if (step === "seller-pick") {
      setLoadingSellers(true);
      fetch(`${API_BASE}/api/sellers`)
        .then((r) => r.json())
        .then((data) => setSellers(data ?? []))
        .catch(() => setSellers([]))
        .finally(() => setLoadingSellers(false));
    }
  }, [step]);

  function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      login("admin");
    } else {
      setPwError("Incorrect password. Please try again.");
    }
  }

  function handleSellerSelect(s: Seller) {
    login("seller", { id: s.id, name: s.name });
  }

  const filteredSellers = sellers.filter((s) =>
    s.name.toLowerCase().includes(sellerSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[hsl(285,22%,4%)] flex flex-col items-center justify-center p-6">
      {/* Background glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[30%] w-[60vw] h-[60vw] rounded-full bg-primary/5 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[20%] w-[40vw] h-[40vw] rounded-full bg-purple-900/10 blur-[80px]" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Logo */}
        <div className="flex justify-center mb-10">
          <img
            src={`${import.meta.env.BASE_URL}images/logo.png`}
            alt="natureal Paris"
            className="h-24 w-auto"
          />
        </div>

        {/* Role selection */}
        {step === "role" && (
          <div className="space-y-4">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-white mb-1">Welcome back</h1>
              <p className="text-white/40 text-sm">Select how you're signing in</p>
            </div>

            <button
              onClick={() => setStep("admin-password")}
              className="w-full flex items-center gap-4 px-6 py-5 rounded-2xl bg-white/5 border border-white/10 hover:border-primary/40 hover:bg-primary/5 transition-all duration-200 group text-left"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center flex-shrink-0">
                <Shield className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-white font-semibold text-base">Admin</p>
                <p className="text-white/40 text-sm mt-0.5">Full inventory management access</p>
              </div>
              <ChevronRight className="w-5 h-5 text-white/20 group-hover:text-primary/60 transition-colors" />
            </button>

            <button
              onClick={() => setStep("seller-pick")}
              className="w-full flex items-center gap-4 px-6 py-5 rounded-2xl bg-white/5 border border-white/10 hover:border-primary/40 hover:bg-primary/5 transition-all duration-200 group text-left"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center flex-shrink-0">
                <User className="w-6 h-6 text-amber-400" />
              </div>
              <div className="flex-1">
                <p className="text-white font-semibold text-base">Seller</p>
                <p className="text-white/40 text-sm mt-0.5">View your wigs and manage your stock</p>
              </div>
              <ChevronRight className="w-5 h-5 text-white/20 group-hover:text-primary/60 transition-colors" />
            </button>
          </div>
        )}

        {/* Admin password */}
        {step === "admin-password" && (
          <div>
            <button
              onClick={() => { setStep("role"); setPassword(""); setPwError(""); }}
              className="flex items-center gap-1.5 text-white/40 hover:text-white/70 text-sm mb-8 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="text-center mb-8">
              <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/25 flex items-center justify-center mx-auto mb-4">
                <Shield className="w-7 h-7 text-primary" />
              </div>
              <h2 className="text-xl font-bold text-white">Admin sign in</h2>
              <p className="text-white/40 text-sm mt-1">Enter the admin password to continue</p>
            </div>

            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setPwError(""); }}
                  placeholder="Admin password"
                  autoFocus
                  className={cn(
                    "w-full px-4 py-3.5 pr-12 rounded-xl bg-white/5 border text-white placeholder:text-white/30 outline-none transition-colors text-sm",
                    pwError ? "border-red-500/60 focus:border-red-500" : "border-white/10 focus:border-primary/50"
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 p-1"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {pwError && <p className="text-red-400 text-xs px-1">{pwError}</p>}
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors"
              >
                Sign in as Admin
              </button>
            </form>
          </div>
        )}

        {/* Seller picker */}
        {step === "seller-pick" && (
          <div>
            <button
              onClick={() => { setStep("role"); setSellerSearch(""); }}
              className="flex items-center gap-1.5 text-white/40 hover:text-white/70 text-sm mb-8 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="text-center mb-6">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center mx-auto mb-4">
                <User className="w-7 h-7 text-amber-400" />
              </div>
              <h2 className="text-xl font-bold text-white">Who are you?</h2>
              <p className="text-white/40 text-sm mt-1">Select your name to access your inventory</p>
            </div>

            <input
              type="text"
              value={sellerSearch}
              onChange={(e) => setSellerSearch(e.target.value)}
              placeholder="Search your name…"
              autoFocus
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 focus:border-primary/50 text-white placeholder:text-white/30 outline-none text-sm mb-3 transition-colors"
            />

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {loadingSellers && (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 text-primary animate-spin" />
                </div>
              )}
              {!loadingSellers && filteredSellers.length === 0 && (
                <p className="text-center text-white/30 text-sm py-6">No sellers found</p>
              )}
              {filteredSellers.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleSellerSelect(s)}
                  className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-white/4 border border-white/8 hover:border-amber-500/30 hover:bg-amber-500/5 transition-all text-left group"
                >
                  <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/20 flex items-center justify-center flex-shrink-0 text-sm font-bold text-amber-400">
                    {s.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-white/80 text-sm font-medium group-hover:text-white transition-colors">{s.name}</span>
                  <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-amber-400/60 ml-auto transition-colors" />
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-center text-white/20 text-xs mt-10">natureal Paris · It's All About Hair</p>
      </div>
    </div>
  );
}
