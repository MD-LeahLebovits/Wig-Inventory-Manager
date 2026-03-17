import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardList, Loader2, CheckCircle, XCircle, Clock, ChevronDown, Package, User
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Status = "pending" | "fulfilled" | "declined";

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
      {/* Header */}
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
          Review and respond to wig requests from your sellers.
        </p>
      </div>

      {/* Tabs */}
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

      {/* Content */}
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
          {filtered.map((r: any) => {
            const { icon: StatusIcon, color } = statusBadge(r.status);
            const isPending = updateMutation.isPending && (updateMutation.variables as any)?.id === r.id;

            return (
              <div
                key={r.id}
                className="flex items-start gap-4 px-5 py-4 rounded-2xl bg-white/4 border border-white/8 hover:border-white/12 transition-colors"
              >
                {/* Icon */}
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Package className="w-5 h-5 text-primary/60" />
                </div>

                {/* Details */}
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

                {/* Status + actions */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={cn("flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border font-medium capitalize", color)}>
                    <StatusIcon className="w-3 h-3" />
                    {r.status}
                  </span>

                  {r.status === "pending" && (
                    <>
                      <button
                        onClick={() => updateMutation.mutate({ id: r.id, status: "fulfilled" })}
                        disabled={isPending}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-medium hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
                      >
                        {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />}
                        Fulfill
                      </button>
                      <button
                        onClick={() => updateMutation.mutate({ id: r.id, status: "declined" })}
                        disabled={isPending}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 text-xs font-medium hover:bg-red-500/20 transition-colors disabled:opacity-50"
                      >
                        <XCircle className="w-3 h-3" /> Decline
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
