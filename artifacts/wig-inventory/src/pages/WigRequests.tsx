import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardList, Loader2, CheckCircle, XCircle, Clock, Package, User,
  Search, AlertCircle, ArrowDownToLine, ChevronDown, ChevronUp
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Status = "pending" | "fulfilled" | "declined";

interface StockResult {
  available: { wigId: string; style: string; color: string; size: string; barcode: string }[];
  assigned: {
    wigId: string; style: string; color: string; size: string; barcode: string;
    assignmentId: string; sellerId: string; sellerName: string;
  }[];
}

const STATUS_TABS: { label: string; value: Status | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Fulfilled", value: "fulfilled" },
  { label: "Declined", value: "declined" },
];

function statusBadge(status: string) {
  if (status === "fulfilled") return { icon: CheckCircle, color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25" };
  if (status === "declined") return { icon: XCircle, color: "text-red-400 bg-red-500/10 border-red-500/25" };
  return { icon: Clock, color: "text-orange-400 bg-orange-500/10 border-orange-500/25" };
}

function RequestCard({ r, onUpdateStatus }: {
  r: any;
  onUpdateStatus: (id: number, status: string) => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { icon: StatusIcon, color } = statusBadge(r.status);
  const [expanded, setExpanded] = useState(false);
  const [stock, setStock] = useState<StockResult | null>(null);
  const [stockLoading, setStockLoading] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);
  const [recalledIds, setRecalledIds] = useState<Set<string>>(new Set());

  const recallMutation = useMutation({
    mutationFn: (body: object) =>
      fetch(`${API_BASE}/api/recall-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then(async (res) => {
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error ?? "Failed");
        }
        return res.json();
      }),
    onSuccess: (_data, vars: any) => {
      setRecalledIds((prev) => new Set([...prev, vars.assignmentId]));
      queryClient.invalidateQueries({ queryKey: ["recall-requests"] });
      toast({ title: "Recall sent", description: `${vars.sellerName} will be notified to ship it back.` });
    },
    onError: (err: any) => {
      toast({ title: "Already requested", description: err.message, variant: "destructive" });
    },
  });

  async function checkStock() {
    if (expanded && stock) { setExpanded(false); return; }
    setExpanded(true);
    if (stock) return;
    setStockLoading(true);
    setStockError(null);
    try {
      const res = await fetch(`${API_BASE}/api/wig-requests/${r.id}/check-stock`);
      if (!res.ok) throw new Error("Failed to check stock");
      const data: StockResult = await res.json();
      setStock(data);
    } catch (e: any) {
      setStockError(e.message);
    } finally {
      setStockLoading(false);
    }
  }

  const totalFound = (stock?.available.length ?? 0) + (stock?.assigned.length ?? 0);
  const isPending = r.status === "pending";

  return (
    <div className="rounded-2xl bg-white/4 border border-white/8 hover:border-white/12 transition-colors overflow-hidden">
      <div className="flex items-start gap-4 px-5 py-4">
        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
          <Package className="w-5 h-5 text-primary/60" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <p className="font-semibold text-white text-sm">
              {[r.wigType, r.color, r.size ? `Size ${r.size}` : ""].filter(Boolean).join(" · ") || "General request"}
            </p>
            {r.quantity > 1 && (
              <span className="text-xs text-white/40 bg-white/6 px-1.5 py-0.5 rounded">×{r.quantity}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-white/40 mb-1">
            <User className="w-3 h-3" />
            <span className="font-medium text-white/60">{r.sellerName}</span>
            <span>·</span>
            <span>{new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
          </div>
          {r.notes && (
            <p className="text-xs text-white/40 mt-1 italic">"{r.notes}"</p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
          <span className={cn("flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border font-medium capitalize", color)}>
            <StatusIcon className="w-3 h-3" />
            {r.status}
          </span>

          {isPending && (
            <button
              onClick={checkStock}
              className={cn(
                "flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border",
                expanded
                  ? "bg-primary/15 border-primary/30 text-primary"
                  : "bg-white/6 border-white/12 text-white/60 hover:text-white hover:bg-white/10"
              )}
            >
              <Search className="w-3 h-3" />
              Check Stock
              {expanded ? <ChevronUp className="w-3 h-3 ml-0.5" /> : <ChevronDown className="w-3 h-3 ml-0.5" />}
            </button>
          )}

          {isPending && (
            <>
              <button
                onClick={() => onUpdateStatus(r.id, "fulfilled")}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-medium hover:bg-emerald-500/20 transition-colors"
              >
                <CheckCircle className="w-3 h-3" /> Fulfill
              </button>
              <button
                onClick={() => onUpdateStatus(r.id, "declined")}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 text-xs font-medium hover:bg-red-500/20 transition-colors"
              >
                <XCircle className="w-3 h-3" /> Decline
              </button>
            </>
          )}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-white/8 mx-0 px-5 py-4 bg-white/2">
          {stockLoading && (
            <div className="flex items-center gap-2 text-white/40 text-sm py-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Checking inventory…
            </div>
          )}

          {stockError && (
            <div className="flex items-center gap-2 text-red-400 text-sm py-2">
              <AlertCircle className="w-4 h-4" /> {stockError}
            </div>
          )}

          {stock && !stockLoading && (
            <div className="space-y-4">
              {totalFound === 0 ? (
                <div className="flex items-center gap-2 text-white/40 text-sm py-1">
                  <AlertCircle className="w-4 h-4 text-orange-400" />
                  No matching wigs found in inventory.
                </div>
              ) : (
                <>
                  {stock.available.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                        <CheckCircle className="w-3 h-3" />
                        Available in Inventory ({stock.available.length})
                      </p>
                      <div className="space-y-1.5">
                        {stock.available.map((w) => (
                          <div key={w.wigId} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-emerald-500/6 border border-emerald-500/15 text-sm">
                            <Package className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                            <span className="text-white/80 flex-1">
                              {[w.style, w.color, w.size ? `Size ${w.size}` : ""].filter(Boolean).join(" · ")}
                            </span>
                            {w.barcode && <span className="text-white/30 text-xs">#{w.barcode}</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {stock.assigned.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-amber-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                        <User className="w-3 h-3" />
                        Assigned to Sellers ({stock.assigned.length})
                      </p>
                      <div className="space-y-1.5">
                        {stock.assigned.map((w) => {
                          const recalled = recalledIds.has(w.assignmentId);
                          return (
                            <div key={w.assignmentId} className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-amber-500/6 border border-amber-500/15">
                              <Package className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm text-white/80">
                                  {[w.style, w.color, w.size ? `Size ${w.size}` : ""].filter(Boolean).join(" · ")}
                                </p>
                                <p className="text-xs text-amber-300/70 mt-0.5 flex items-center gap-1">
                                  <User className="w-3 h-3" /> With {w.sellerName}
                                </p>
                              </div>
                              {w.barcode && <span className="text-white/30 text-xs">#{w.barcode}</span>}
                              <button
                                disabled={recalled || recallMutation.isPending}
                                onClick={() => recallMutation.mutate({
                                  wigRequestId: r.id,
                                  assignmentId: w.assignmentId,
                                  sellerId: w.sellerId,
                                  sellerName: w.sellerName,
                                  wigId: w.wigId,
                                  wigStyle: w.style,
                                  wigColor: w.color,
                                  wigSize: w.size,
                                })}
                                className={cn(
                                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border flex-shrink-0",
                                  recalled
                                    ? "bg-white/5 border-white/10 text-white/30 cursor-not-allowed"
                                    : "bg-violet-500/12 border-violet-500/25 text-violet-300 hover:bg-violet-500/20"
                                )}
                              >
                                {recallMutation.isPending && !recalled ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ArrowDownToLine className="w-3 h-3" />
                                )}
                                {recalled ? "Recall Sent" : "Request Return"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function WigRequests() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<Status | "all">("pending");

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["wig-requests-admin"],
    queryFn: () => fetch(`${API_BASE}/api/wig-requests`).then((r) => r.json()),
    refetchInterval: 30_000,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      fetch(`${API_BASE}/api/wig-requests/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }).then((r) => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wig-requests-admin"] });
      toast({ title: "Request updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Could not update request.", variant: "destructive" });
    },
  });

  const filtered = activeTab === "all"
    ? requests
    : requests.filter((r: any) => r.status === activeTab);

  const pendingCount = requests.filter((r: any) => r.status === "pending").length;

  return (
    <div>
      <div className="mb-7">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-white">Wig Requests</h1>
          {pendingCount > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-orange-500/15 border border-orange-500/25 text-orange-400 text-xs font-bold">
              {pendingCount} pending
            </span>
          )}
        </div>
        <p className="text-white/40 text-sm mt-1">
          Review seller requests — check inventory, request returns from sellers, or fulfill directly.
        </p>
      </div>

      <div className="flex items-center gap-1 mb-6 bg-white/4 border border-white/8 rounded-xl p-1 w-fit">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-medium transition-all",
              activeTab === tab.value
                ? "bg-white/10 text-white shadow-sm"
                : "text-white/40 hover:text-white/70"
            )}
          >
            {tab.label}
            {tab.value === "pending" && pendingCount > 0 && (
              <span className="ml-1.5 text-[10px] bg-orange-500/20 text-orange-400 rounded-full px-1.5 py-0.5">
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-white/30">
          <ClipboardList className="w-12 h-12 mb-4 opacity-30" />
          <p className="font-medium">No {activeTab === "all" ? "" : activeTab} requests</p>
          <p className="text-sm mt-1">Requests from sellers will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r: any) => (
            <RequestCard
              key={r.id}
              r={r}
              onUpdateStatus={(id, status) => updateMutation.mutate({ id, status })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
