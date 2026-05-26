import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Package, Users, Tag, ScanLine, RotateCcw, LogOut, Bell, Clock, Send, ShoppingCart, Sparkles, ClipboardList, Barcode } from "lucide-react";
import { useOrder } from "@/context/OrderContext";
import { useGetAssignments } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { ChatBot } from "@/components/ChatBot";
import { useAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/sellers", label: "Sellers", icon: Users },
  { href: "/assignments", label: "Assignments", icon: Tag },
  { href: "/pending", label: "Pending Shipments", icon: Clock },
  { href: "/dispatched", label: "Dispatched", icon: Send },
  { href: "/scan", label: "Scan Wig", icon: ScanLine },
  { href: "/shipments", label: "Incoming Shipments", icon: Barcode },
  { href: "/reorder", label: "Reorder Center", icon: RotateCcw },
  { href: "/requests", label: "Wig Requests", icon: ClipboardList },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [chatOpen, setChatOpen] = useState(false);
  const { logout } = useAuth();
  const { items } = useOrder();
  const orderCount = items.reduce((s, i) => s + (parseInt(i.quantity) || 0), 0);
  const { data: allAssignments } = useGetAssignments();
  const pendingCount = (allAssignments || []).filter((a) => a.status === "pending").length;
  const dispatchedCount = (allAssignments || []).filter((a) => a.status === "dispatched").length;

  const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
  const [wigRequestCount, setWigRequestCount] = useState(0);
  React.useEffect(() => {
    fetch(`${API_BASE}/api/wig-requests`)
      .then((r) => r.json())
      .then((d: any[]) => setWigRequestCount(d.filter((r) => r.status === "pending").length))
      .catch(() => {});
    const interval = setInterval(() => {
      fetch(`${API_BASE}/api/wig-requests`)
        .then((r) => r.json())
        .then((d: any[]) => setWigRequestCount(d.filter((r) => r.status === "pending").length))
        .catch(() => {});
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-white/10 bg-black flex flex-col z-20 hidden md:flex shadow-sm">
        <div className="h-24 flex items-center justify-center px-6 border-b border-white/5">
          <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="natureal Paris" className="h-20 w-auto" />
        </div>
        
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          <div className="text-xs font-semibold text-white/30 uppercase tracking-wider mb-4 px-2">Main Menu</div>
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
            const badge =
              item.href === "/pending" && pendingCount > 0 ? { count: pendingCount, color: "bg-orange-500/80" } :
              item.href === "/dispatched" && dispatchedCount > 0 ? { count: dispatchedCount, color: "bg-blue-500/80" } :
              item.href === "/requests" && wigRequestCount > 0 ? { count: wigRequestCount, color: "bg-amber-500/80" } :
              null;
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20" 
                    : "text-white/60 hover:bg-white/5 hover:text-white"
                )}
              >
                <item.icon className={cn("w-5 h-5 flex-shrink-0", isActive ? "text-primary-foreground" : "text-white/40 group-hover:text-primary")} />
                <span className="flex-1">{item.label}</span>
                {badge !== null && (
                  <span className={cn(
                    "text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1",
                    isActive ? "bg-white/30 text-white" : `${badge.color} text-white`
                  )}>
                    {badge.count}
                  </span>
                )}
              </Link>
            );
          })}

          <div className="mt-2 pt-2 border-t border-white/5">
            <Link
              href="/order"
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group",
                location === "/order"
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                  : "text-white/60 hover:bg-white/5 hover:text-white"
              )}
            >
              <ShoppingCart className={cn("w-5 h-5", location === "/order" ? "text-primary-foreground" : "text-white/40 group-hover:text-primary")} />
              <span className="flex-1">My Order</span>
              {orderCount > 0 && (
                <span className="ml-auto bg-primary text-primary-foreground text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                  {orderCount}
                </span>
              )}
            </Link>
          </div>
        </nav>

        {/* Bottom section: Lacey + Sign Out */}
        <div className="p-4 border-t border-white/5 space-y-1">
          {/* Ask Lacey button */}
          <button
            onClick={() => setChatOpen((v) => !v)}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-sm font-medium transition-all duration-200 group",
              chatOpen
                ? "bg-primary/15 text-primary border border-primary/25"
                : "text-white/60 hover:bg-white/5 hover:text-white"
            )}
          >
            <div className={cn(
              "w-5 h-5 flex-shrink-0 flex items-center justify-center rounded-md transition-colors",
              chatOpen ? "text-primary" : "text-white/40 group-hover:text-primary"
            )}>
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="flex-1 text-left">Ask Lacey</span>
            {chatOpen && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
            )}
          </button>

          {/* Sign Out */}
          <button
            onClick={logout}
            className="flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-sm font-medium text-white/50 hover:bg-white/5 hover:text-red-400 transition-colors group"
          >
            <LogOut className="w-5 h-5 text-white/40 group-hover:text-red-400" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-[hsl(285,22%,7%)]">
        <header className="h-16 flex-shrink-0 bg-[hsl(285,18%,10%)]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between px-8 z-10">
          <h2 className="font-display font-semibold text-xl text-white/90">
            {NAV_ITEMS.find(i => i.href === location)?.label ?? (location === "/order" ? "My Order" : location === "/shipments" ? "Incoming Shipments" : "Dashboard")}
          </h2>
          <div className="flex items-center gap-4">
            <button className="p-2 text-white/40 hover:text-white/80 hover:bg-white/10 rounded-full transition-colors relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[hsl(285,18%,10%)]" />
            </button>
            <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-primary to-blue-400 text-white flex items-center justify-center font-bold text-sm shadow-sm ring-2 ring-[hsl(285,18%,10%)]">
              AD
            </div>
          </div>
        </header>
        
        <div className="flex-1 overflow-auto p-4 sm:p-8">
          <div className="mx-auto max-w-7xl animate-in fade-in slide-in-from-bottom-4 duration-500">
            {children}
          </div>
        </div>
      </main>

      {/* Lacey chat panel */}
      <ChatBot open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}
