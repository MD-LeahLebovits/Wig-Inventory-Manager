import React from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Package, Users, Tag, ScanLine, LogOut, Bell } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/sellers", label: "Sellers", icon: Users },
  { href: "/assignments", label: "Assignments", icon: Tag },
  { href: "/scan", label: "Scan Wig", icon: ScanLine },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-white/10 bg-[hsl(260,25%,6%)] flex flex-col z-20 hidden md:flex shadow-sm">
        <div className="h-16 flex items-center px-6 border-b border-white/5">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="natureal Paris" className="h-10 w-auto rounded-lg" />
            <span className="font-display font-bold text-2xl tracking-normal text-primary drop-shadow-sm">It's All About Hair</span>
          </div>
        </div>
        
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          <div className="text-xs font-semibold text-white/30 uppercase tracking-wider mb-4 px-2">Main Menu</div>
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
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
                <item.icon className={cn("w-5 h-5", isActive ? "text-primary-foreground" : "text-white/40 group-hover:text-primary")} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/5">
          <button className="flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-sm font-medium text-white/50 hover:bg-white/5 hover:text-red-400 transition-colors group">
            <LogOut className="w-5 h-5 text-white/40 group-hover:text-red-400" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-[hsl(260,20%,8%)]">
        <header className="h-16 flex-shrink-0 bg-[hsl(260,18%,10%)]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between px-8 z-10">
          <h2 className="font-display font-semibold text-xl text-white/90">
            {NAV_ITEMS.find(i => i.href === location)?.label || "Dashboard"}
          </h2>
          <div className="flex items-center gap-4">
            <button className="p-2 text-white/40 hover:text-white/80 hover:bg-white/10 rounded-full transition-colors relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[hsl(260,18%,10%)]" />
            </button>
            <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-primary to-blue-400 text-white flex items-center justify-center font-bold text-sm shadow-sm ring-2 ring-[hsl(260,18%,10%)]">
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
    </div>
  );
}
