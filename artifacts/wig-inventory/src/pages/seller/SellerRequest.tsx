import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Loader2, CheckCircle, Clock, XCircle, Send } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface RequestForm {
  wigType: string;
  color: string;
  size: string;
  quantity: number;
  notes: string;
}

const EMPTY_FORM: RequestForm = { wigType: "", color: "", size: "", quantity: 1, notes: "" };

export default function SellerRequest() {
  const { seller } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<RequestForm>(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);

  // Fetch wigs to derive unique names, colors, sizes
  const { data: wigOptions } = useQuery({
    queryKey: ["wigs-options"],
    queryFn: () =>
      fetch(`${API_BASE}/api/wigs`)
        .then((r) => r.json())
        .then((wigs: any[]) => {
          const styles = [...new Set(wigs.map((w) => w.style).filter(Boolean))].sort() as string[];
          const colors = [...new Set(wigs.map((w) => w.color).filter(Boolean))].sort() as string[];
          const sizes = [...new Set(wigs.map((w) => w.size).filter(Boolean))]
            .sort((a: string, b: string) => Number(a) - Number(b)) as string[];
          return { styles, colors, sizes };
        }),
    staleTime: 1000 * 60 * 10,
  });

  const { data: myRequests = [], isLoading: loadingRequests } = useQuery({
    queryKey: ["my-requests", seller?.id],
    queryFn: () =>
      fetch(`${API_BASE}/api/wig-requests`)
        .then((r) => r.json())
        .then((all: any[]) => all.filter((r) => r.sellerId === seller?.id)),
    enabled: !!seller?.id,
    refetchInterval: 60_000,
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      fetch(`${API_BASE}/api/wig-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerId: seller!.id,
          sellerName: seller!.name,
          wigType: form.wigType || undefined,
          color: form.color || undefined,
          size: form.size || undefined,
          quantity: form.quantity,
          notes: form.notes || undefined,
        }),
      }).then((r) => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-requests", seller?.id] });
      queryClient.invalidateQueries({ queryKey: ["wig-requests-admin"] });
      setForm(EMPTY_FORM);
      setSubmitted(true);
      setTimeout(() => setSubmitted(false), 3000);
      toast({ title: "Request sent!", description: "Your admin will review your request." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send request.", variant: "destructive" });
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitMutation.mutate();
  }

  const statusIcon = (status: string) => {
    if (status === "fulfilled") return <CheckCircle className="w-4 h-4 text-emerald-400" />;
    if (status === "declined") return <XCircle className="w-4 h-4 text-red-400" />;
    return <Clock className="w-4 h-4 text-orange-400" />;
  };
  const statusColor = (status: string) => {
    if (status === "fulfilled") return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
    if (status === "declined") return "text-red-400 bg-red-500/10 border-red-500/20";
    return "text-orange-400 bg-orange-500/10 border-orange-500/20";
  };

  const styles = wigOptions?.styles ?? [];
  const colors = wigOptions?.colors ?? [];
  const sizes = wigOptions?.sizes ?? [];

  return (
    <div className="space-y-8">
      {/* New request form */}
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Request Wigs</h1>
          <p className="text-white/40 text-sm mt-1">
            Tell your admin what you need and they'll arrange it.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white/4 border border-white/8 rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            {/* Wig name / style */}
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-2">
                Wig Name
              </label>
              <select
                value={form.wigType}
                onChange={(e) => setForm((f) => ({ ...f, wigType: e.target.value }))}
                style={{ backgroundColor: "hsl(285,25%,12%)", color: "white" }}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 text-sm outline-none focus:border-primary/50 transition-colors"
              >
                <option value="" style={{ backgroundColor: "hsl(285,25%,12%)" }}>Any style</option>
                {styles.map((s) => (
                  <option key={s} value={s} style={{ backgroundColor: "hsl(285,25%,12%)" }}>{s}</option>
                ))}
              </select>
            </div>

            {/* Color */}
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-2">
                Color
              </label>
              <select
                value={form.color}
                onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                style={{ backgroundColor: "hsl(285,25%,12%)", color: "white" }}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 text-sm outline-none focus:border-primary/50 transition-colors"
              >
                <option value="" style={{ backgroundColor: "hsl(285,25%,12%)" }}>Any color</option>
                {colors.map((c) => (
                  <option key={c} value={c} style={{ backgroundColor: "hsl(285,25%,12%)" }}>{c}</option>
                ))}
              </select>
            </div>

            {/* Size */}
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-2">
                Size
              </label>
              <select
                value={form.size}
                onChange={(e) => setForm((f) => ({ ...f, size: e.target.value }))}
                style={{ backgroundColor: "hsl(285,25%,12%)", color: "white" }}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 text-sm outline-none focus:border-primary/50 transition-colors"
              >
                <option value="" style={{ backgroundColor: "hsl(285,25%,12%)" }}>Any size</option>
                {sizes.map((s) => (
                  <option key={s} value={s} style={{ backgroundColor: "hsl(285,25%,12%)" }}>{s}</option>
                ))}
              </select>
            </div>

            {/* Quantity */}
            <div>
              <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-2">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={form.quantity}
                onChange={(e) => setForm((f) => ({ ...f, quantity: parseInt(e.target.value) || 1 }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none focus:border-primary/50 transition-colors"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-white/50 uppercase tracking-wide mb-2">
              Notes / Preferences
            </label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Any specific requirements, urgency, customer details…"
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none focus:border-primary/50 transition-colors placeholder:text-white/25 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitMutation.isPending || submitted}
            className={cn(
              "w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all",
              submitted
                ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
                : "bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            )}
          >
            {submitMutation.isPending ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</>
            ) : submitted ? (
              <><CheckCircle className="w-4 h-4" /> Request sent!</>
            ) : (
              <><Send className="w-4 h-4" /> Send Request</>
            )}
          </button>
        </form>
      </div>

      {/* Past requests */}
      {(myRequests.length > 0 || loadingRequests) && (
        <div>
          <h2 className="text-base font-semibold text-white mb-4">Your Past Requests</h2>
          {loadingRequests ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-5 h-5 text-primary animate-spin" />
            </div>
          ) : (
            <div className="space-y-2">
              {myRequests.map((r: any) => (
                <div
                  key={r.id}
                  className="flex items-start gap-4 px-4 py-3.5 rounded-xl bg-white/3 border border-white/6"
                >
                  {statusIcon(r.status)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-medium">
                      {[r.wigType, r.color, r.size ? `Size ${r.size}` : ""].filter(Boolean).join(" · ") || "General request"}
                      {r.quantity > 1 && (
                        <span className="text-white/50"> × {r.quantity}</span>
                      )}
                    </p>
                    {r.notes && (
                      <p className="text-xs text-white/40 mt-0.5 truncate">{r.notes}</p>
                    )}
                    <p className="text-[11px] text-white/30 mt-1">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "text-[11px] px-2 py-0.5 rounded-full border font-medium capitalize flex-shrink-0",
                      statusColor(r.status)
                    )}
                  >
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
