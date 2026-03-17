import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Package, Loader2, AlertCircle, ArrowDownToLine, XCircle, CheckCircle, Truck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function SellerRecalls() {
  const { seller } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirming, setConfirming] = useState<{ id: number; action: "accepted" | "declined" } | null>(null);

  const { data: recalls = [], isLoading, error } = useQuery({
    queryKey: ["seller-recalls", seller?.id],
    queryFn: () => fetch(`${API_BASE}/api/recall-requests/seller/${seller!.id}`).then((r) => r.json()),
    enabled: !!seller?.id,
    refetchInterval: 30_000,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      fetch(`${API_BASE}/api/recall-requests/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }).then(async (res) => {
        if (!res.ok) throw new Error("Failed");
        return res.json();
      }),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["seller-recalls", seller?.id] });
      queryClient.invalidateQueries({ queryKey: ["seller-wigs", seller?.id] });
      setConfirming(null);
      if (vars.status === "accepted") {
        toast({ title: "Wig shipped back", description: "The wig has been marked as returned to admin." });
      } else {
        toast({ title: "Recall declined", description: "You've declined the return request." });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Could not process this action.", variant: "destructive" });
      setConfirming(null);
    },
  });

  if (isLoading) return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
    </div>
  );

  if (error) return (
    <div className="flex items-center gap-3 text-red-400 py-12 justify-center">
      <AlertCircle className="w-5 h-5" /> Failed to load recall requests.
    </div>
  );

  return (
    <div>
      <div className="mb-7">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-white">Return Requests</h1>
          {recalls.length > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/25 text-violet-300 text-xs font-bold">
              {recalls.length} pending
            </span>
          )}
        </div>
        <p className="text-white/40 text-sm mt-1">
          Admin is requesting these wigs back. Ship them back or decline.
        </p>
      </div>

      {recalls.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-white/30">
          <CheckCircle className="w-12 h-12 mb-4 opacity-30" />
          <p className="font-medium">No return requests</p>
          <p className="text-sm mt-1">Admin hasn't requested any of your wigs back.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {recalls.map((recall: any) => {
            const isConfirming = confirming?.id === recall.id;
            const isPending = statusMutation.isPending && (statusMutation.variables as any)?.id === recall.id;

            return (
              <div
                key={recall.id}
                className="rounded-2xl bg-white/4 border border-violet-500/20 hover:border-violet-500/35 transition-colors overflow-hidden"
              >
                <div className="flex items-start gap-4 px-5 py-4">
                  <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <ArrowDownToLine className="w-5 h-5 text-violet-400" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white text-sm mb-1">
                      {[recall.wigStyle, recall.wigColor, recall.wigSize ? `Size ${recall.wigSize}` : ""].filter(Boolean).join(" · ") || "Wig return requested"}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-white/40">
                      <Truck className="w-3 h-3 text-violet-400" />
                      <span>Admin is requesting this wig back</span>
                      <span>·</span>
                      <span>{new Date(recall.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isConfirming ? (
                      <>
                        <span className="text-xs text-white/50 mr-1">
                          {confirming.action === "accepted" ? "Confirm ship back?" : "Decline request?"}
                        </span>
                        <button
                          onClick={() => statusMutation.mutate({ id: recall.id, status: confirming.action })}
                          disabled={isPending}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border disabled:opacity-50",
                            confirming.action === "accepted"
                              ? "bg-violet-500/15 border-violet-500/30 text-violet-300 hover:bg-violet-500/25"
                              : "bg-red-500/15 border-red-500/30 text-red-400 hover:bg-red-500/25"
                          )}
                        >
                          {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : "Confirm"}
                        </button>
                        <button
                          onClick={() => setConfirming(null)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/50 text-xs font-medium hover:text-white transition-colors"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => setConfirming({ id: recall.id, action: "accepted" })}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/12 border border-violet-500/25 text-violet-300 text-xs font-medium hover:bg-violet-500/20 transition-colors"
                        >
                          <Truck className="w-3.5 h-3.5" /> Ship Back
                        </button>
                        <button
                          onClick={() => setConfirming({ id: recall.id, action: "declined" })}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/8 border border-red-500/20 text-red-400 text-xs font-medium hover:bg-red-500/18 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Decline
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
