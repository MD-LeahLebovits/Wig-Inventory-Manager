import React from "react";
import { Link, useLocation } from "wouter";
import { Package, Inbox, PlusCircle, LogOut, ArrowDownToLine } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const NAV_ITEMS = [
  { href: "/seller", label: "My Wigs", icon: Package },
  { href: "/seller/incoming", label: "Incoming", icon: Inbox },
  { href: "/seller/request", label: "Request Wigs", icon: PlusCircle },
  { href: "/seller/recalls", label: "Return Requests", icon: ArrowDownToLine },
];

export function SellerLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { seller, logout } = useAuth();

  const { data: recalls = [] } = useQuery({
    queryKey: ["seller-recalls", seller?.id],
    queryFn: () =>
      fetch(`${API_BASE}/api/recall-requests/seller/${seller!.id}`).then((r) => r.json()),
    enabled: !!seller?.id,
    refetchInterval: 30_000,
  });

  const recallCount = (recalls as any[]).length;

  const pageLabel = NAV_ITEMS.find((i) => i.href === location)?.label ?? "My Wigs";

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-white/10 bg-black flex flex-col z-20 hidden md:flex shadow-sm">
        <div className="h-24 flex items-center justify-center px-6 border-b border-white/5">
          <img
            src={`${import.meta.env.BASE_URL}images/logo.png`}
            alt="natureal Paris"
            className="h-20 w-auto"
          />
        </div>

        {/* Seller identity badge */}
        <div className="mx-4 mt-5 mb-2 px-3 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
          <p className="text-[10px] font-semibold text-amber-400/70 uppercase tracking-wider mb-0.5">Signed in as</p>
          <p className="text-sm font-bold text-amber-300 truncate">{seller?.name ?? "Seller"}</p>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1.5 overflow-y-auto">
          <div className="text-xs font-semibold text-white/30 uppercase tracking-wider mb-3 px-2">Seller Portal</div>
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
            const badge = item.href === "/seller/recalls" && recallCount > 0 ? recallCount : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group",
                  isActive
                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/25"
                    : "text-white/60 hover:bg-white/5 hover:text-white"
                )}
              >
                <item.icon className={cn("w-5 h-5 flex-shrink-0", isActive ? "text-amber-400" : "text-white/40 group-hover:text-amber-400")} />
                <span className="flex-1">{item.label}</span>
                {badge > 0 && (
                  <span className="ml-auto flex-shrink-0 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-violet-500 text-white text-[10px] font-bold px-1">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/5">
          <button
            onClick={logout}
            className="flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-sm font-medium text-white/50 hover:bg-white/5 hover:text-red-400 transition-colors group"
          >
            <LogOut className="w-5 h-5 text-white/40 group-hover:text-red-400" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 bg-[hsl(285,22%,7%)]">
        <header className="h-16 flex-shrink-0 bg-[hsl(285,18%,10%)]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between px-8 z-10">
          <h2 className="font-display font-semibold text-xl text-white/90">{pageLabel}</h2>
          <div className="flex items-center gap-3">
            {recallCount > 0 && (
              <Link href="/seller/recalls">
                <span className="text-xs text-violet-300 bg-violet-500/12 border border-violet-500/25 px-2.5 py-1 rounded-full font-medium cursor-pointer hover:bg-violet-500/20 transition-colors flex items-center gap-1.5">
                  <ArrowDownToLine className="w-3 h-3" />
                  {recallCount} return request{recallCount !== 1 ? "s" : ""}
                </span>
              </Link>
            )}
            <span className="text-xs text-amber-400/70 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full font-medium">
              Seller Portal
            </span>
            <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-amber-500 to-orange-400 text-white flex items-center justify-center font-bold text-sm shadow-sm ring-2 ring-[hsl(285,18%,10%)]">
              {seller?.name?.charAt(0)?.toUpperCase() ?? "S"}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-4 sm:p-8">
          <div className="mx-auto max-w-5xl animate-in fade-in slide-in-from-bottom-4 duration-500">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
