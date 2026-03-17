import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Package, RotateCcw, DollarSign, Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function fetchMyWigs(sellerId: string) {
  return fetch(`${API_BASE}/api/sellers/${sellerId}/assignments?status=assigned`)
    .then((r) => r.json());
}

type ConfirmAction = { id: string; type: "return" | "sold" } | null;

export default function SellerInventory() {
  const { seller } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirming, setConfirming] = useState<ConfirmAction>(null);

  const { data: wigs = [], isLoading, error } = useQuery({
    queryKey: ["seller-wigs", seller?.id],
    queryFn: () => fetchMyWigs(seller!.id),
    enabled: !!seller?.id,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      fetch(`${API_BASE}/api/assignments/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }).then((r) => r.json()),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["seller-wigs", seller?.id] });
      queryClient.invalidateQueries({ queryKey: ["assignments"] });
      const label = vars.status === "returned" ? "returned" : "marked as sold";
      toast({ title: `Wig ${label}`, description: `The wig has been ${label}.` });
      setConfirming(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Action failed. Please try again.", variant: "destructive" });
      setConfirming(null);
    },
  });

  function confirm(id: string, type: "return" | "sold") {
    const status = type === "sold" ? "sold" : "returned";
    statusMutation.mutate({ id, status });
  }

  if (isLoading) return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
    </div>
  );

  if (error) return (
    <div className="flex items-center gap-3 text-red-400 py-12 justify-center">
      <AlertCircle className="w-5 h-5" /> Failed to load your wigs.
    </div>
  );

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-white">My Wigs</h1>
        <p className="text-white/40 text-sm mt-1">
          {wigs.length === 0
            ? "No wigs currently assigned to you."
            : `${wigs.length} wig${wigs.length !== 1 ? "s" : ""} in your inventory`}
        </p>
      </div>

      {wigs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-white/30">
          <Package className="w-12 h-12 mb-4 opacity-30" />
          <p className="font-medium">No wigs assigned yet</p>
          <p className="text-sm mt-1">Contact your admin or request wigs from the sidebar.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {wigs.map((a: any) => {
            const isConfirming = confirming?.id === a.id;
            const isPending = statusMutation.isPending && statusMutation.variables?.id === a.id;

            return (
              <div
                key={a.id}
                className="flex items-center gap-4 px-5 py-4 rounded-2xl bg-white/4 border border-white/8 hover:border-white/12 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
                  <Package className="w-5 h-5 text-primary/60" />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white text-sm truncate">
                    {a.wig?.style ?? a.wig?.name ?? "Wig"}
                  </p>
                  <div className="flex items-center gap-3 mt-0.5 text-xs text-white/40">
                    {a.wig?.color && <span>{a.wig.color}</span>}
                    {a.wig?.size && <span>· Size {a.wig.size}</span>}
                    {a.wig?.barcode && <span>· #{a.wig.barcode}</span>}
                  </div>
                </div>

                {a.wig?.sellingPrice && (
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-bold text-white">${parseFloat(a.wig.sellingPrice).toFixed(2)}</p>
                    <p className="text-[10px] text-white/30">price</p>
                  </div>
                )}

                {/* Action area */}
                {isConfirming ? (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-xs text-white/50">
                      {confirming.type === "sold" ? "Mark as sold?" : "Confirm return?"}
                    </span>
                    <button
                      onClick={() => confirm(a.id, confirming.type)}
                      disabled={isPending}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50",
                        confirming.type === "sold"
                          ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                          : "bg-red-500/15 border border-red-500/30 text-red-400 hover:bg-red-500/25"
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
                  </div>
                ) : (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => setConfirming({ id: a.id, type: "sold" })}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium hover:bg-emerald-500/20 transition-colors"
                    >
                      <DollarSign className="w-3.5 h-3.5" /> Mark Sold
                    </button>
                    <button
                      onClick={() => setConfirming({ id: a.id, type: "return" })}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/50 text-xs font-medium hover:text-white hover:border-white/20 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Return
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
