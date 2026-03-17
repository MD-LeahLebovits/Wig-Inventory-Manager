import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Inbox, Clock, Send, CheckCircle, Loader2, AlertCircle, Package } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function fetchIncoming(sellerId: string) {
  return fetch(`${API_BASE}/api/sellers/${sellerId}/assignments?status=pending,dispatched`)
    .then((r) => r.json());
}

export default function SellerIncoming() {
  const { seller } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: incoming = [], isLoading, error } = useQuery({
    queryKey: ["seller-incoming", seller?.id],
    queryFn: () => fetchIncoming(seller!.id),
    enabled: !!seller?.id,
    refetchInterval: 30_000,
  });

  const receiveMutation = useMutation({
    mutationFn: (assignmentId: string) =>
      fetch(`${API_BASE}/api/assignments/${assignmentId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "assigned" }),
      }).then((r) => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-incoming", seller?.id] });
      queryClient.invalidateQueries({ queryKey: ["seller-wigs", seller?.id] });
      toast({ title: "Received!", description: "Wig moved to your active inventory." });
    },
    onError: () => {
      toast({ title: "Error", description: "Could not mark as received.", variant: "destructive" });
    },
  });

  const pending = incoming.filter((a: any) => a.status === "pending");
  const dispatched = incoming.filter((a: any) => a.status === "dispatched");

  if (isLoading) return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
    </div>
  );

  if (error) return (
    <div className="flex items-center gap-3 text-red-400 py-12 justify-center">
      <AlertCircle className="w-5 h-5" /> Failed to load incoming wigs.
    </div>
  );

  const empty = incoming.length === 0;

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-white">Incoming Wigs</h1>
        <p className="text-white/40 text-sm mt-1">
          {empty ? "Nothing incoming right now." : `${dispatched.length} on the way · ${pending.length} pending dispatch`}
        </p>
      </div>

      {empty ? (
        <div className="flex flex-col items-center justify-center py-20 text-white/30">
          <Inbox className="w-12 h-12 mb-4 opacity-30" />
          <p className="font-medium">No incoming wigs</p>
          <p className="text-sm mt-1">When wigs are assigned or dispatched to you, they'll appear here.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Dispatched — on the way */}
          {dispatched.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <Send className="w-4 h-4 text-blue-400" />
                <h2 className="text-sm font-semibold text-blue-400 uppercase tracking-wider">On the way ({dispatched.length})</h2>
              </div>
              <div className="grid gap-3">
                {dispatched.map((a: any) => (
                  <div key={a.id} className="flex items-center gap-4 px-5 py-4 rounded-2xl bg-blue-500/5 border border-blue-500/20 hover:border-blue-500/30 transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
                      <Send className="w-5 h-5 text-blue-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white text-sm truncate">{a.wig?.style ?? a.wig?.name ?? "Wig"}</p>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-white/40">
                        {a.wig?.color && <span>{a.wig.color}</span>}
                        {a.wig?.size && <span>· {a.wig.size}</span>}
                        {a.updatedAt && <span>· Dispatched {new Date(a.updatedAt).toLocaleDateString()}</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => receiveMutation.mutate(a.id)}
                      disabled={receiveMutation.isPending}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/25 transition-colors disabled:opacity-50 flex-shrink-0"
                    >
                      {receiveMutation.isPending && receiveMutation.variables === a.id
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <CheckCircle className="w-3.5 h-3.5" />
                      }
                      Mark Received
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Pending — waiting to be dispatched */}
          {pending.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4 text-orange-400" />
                <h2 className="text-sm font-semibold text-orange-400 uppercase tracking-wider">Pending dispatch ({pending.length})</h2>
              </div>
              <div className="grid gap-3">
                {pending.map((a: any) => (
                  <div key={a.id} className="flex items-center gap-4 px-5 py-4 rounded-2xl bg-orange-500/5 border border-orange-500/15 transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center flex-shrink-0">
                      <Clock className="w-5 h-5 text-orange-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white text-sm truncate">{a.wig?.style ?? a.wig?.name ?? "Wig"}</p>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-white/40">
                        {a.wig?.color && <span>{a.wig.color}</span>}
                        {a.wig?.size && <span>· {a.wig.size}</span>}
                        <span>· Assigned {new Date(a.assignedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <span className="text-xs px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/20 font-medium flex-shrink-0">
                      Awaiting dispatch
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
