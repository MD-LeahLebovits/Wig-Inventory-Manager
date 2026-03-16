import React, { useEffect, useRef, useState } from "react";
import {
  X, MapPin, Package, Phone, ExternalLink,
  Loader2, CheckCircle, AlertCircle, Car,
} from "lucide-react";
import { type Assignment } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const API_BASE      = import.meta.env.BASE_URL.replace(/\/$/, "");
const PICKUP_NAME   = "natureal Paris";
const PICKUP_ADDR   = "1234 Beauty Blvd, Los Angeles, CA 90001";
const PICKUP_PHONE  = "(555) 000-0000";

interface DeliveryGroup {
  sellerId: string;
  sellerName: string;
  sellerPhone?: string;
  address: string;
  assignments: Assignment[];
  status: "idle" | "quoting" | "quoted" | "booking" | "booked" | "error";
  quote?: { fee: number; currency: string; eta: number };
  trackingUrl?: string;
  error?: string;
}

function uberDeepLink(dropoff: string) {
  const pu = encodeURIComponent(PICKUP_ADDR);
  const do_ = encodeURIComponent(dropoff);
  return `https://m.uber.com/ul/?action=setPickup&pickup[formatted_address]=${pu}&dropoff[formatted_address]=${do_}`;
}

function fmtFee(fee: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(fee / 100);
}

export function UberBookingModal({
  assignments,
  onClose,
  onDispatched,
}: {
  assignments: Assignment[];
  onClose: () => void;
  onDispatched: (ids: string[]) => void;
}) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [groups, setGroups] = useState<DeliveryGroup[]>([]);
  const [dispatchingManual, setDispatchingManual] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/uber/status`)
      .then(r => r.json())
      .then(d => setConfigured(d.configured))
      .catch(() => setConfigured(false));
  }, []);

  useEffect(() => {
    const map = new Map<string, DeliveryGroup>();
    for (const a of assignments) {
      if (!a.seller) continue;
      const addr = a.seller.workAddress ?? a.seller.homeAddress ?? "";
      if (!addr) continue;
      const key = a.seller.id;
      if (!map.has(key)) {
        map.set(key, {
          sellerId: a.seller.id,
          sellerName: a.seller.name,
          sellerPhone: a.seller.phone ?? undefined,
          address: addr,
          assignments: [],
          status: "idle",
        });
      }
      map.get(key)!.assignments.push(a);
    }
    setGroups([...map.values()]);
  }, [assignments]);

  function updateGroup(sellerId: string, patch: Partial<DeliveryGroup>) {
    setGroups(prev => prev.map(g => g.sellerId === sellerId ? { ...g, ...patch } : g));
  }

  async function handleGetQuote(g: DeliveryGroup) {
    updateGroup(g.sellerId, { status: "quoting", error: undefined });
    try {
      const res = await fetch(`${API_BASE}/api/uber/quote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dropoffAddress: g.address }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Quote failed");
      updateGroup(g.sellerId, { status: "quoted", quote: data });
    } catch (e: any) {
      updateGroup(g.sellerId, { status: "error", error: e.message });
    }
  }

  async function handleBook(g: DeliveryGroup) {
    updateGroup(g.sellerId, { status: "booking", error: undefined });
    try {
      const res = await fetch(`${API_BASE}/api/uber/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentIds: g.assignments.map(a => a.id),
          dropoffAddress: g.address,
          dropoffName: g.sellerName,
          dropoffPhone: g.sellerPhone,
          items: g.assignments.map(a => ({
            name: a.wig?.name ?? "Wig",
            quantity: 1,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Booking failed");
      updateGroup(g.sellerId, { status: "booked", trackingUrl: data.trackingUrl });
    } catch (e: any) {
      updateGroup(g.sellerId, { status: "error", error: e.message });
    }
  }

  const bookedIds = groups.filter(g => g.status === "booked").flatMap(g => g.assignments.map(a => a.id));
  const allBooked = groups.length > 0 && groups.every(g => g.status === "booked");
  const someBooked = bookedIds.length > 0;

  const allIds = assignments.map(a => a.id);

  function handleDispatchManual() {
    setDispatchingManual(true);
    onDispatched(allIds);
  }

  function handleDoneBooked() {
    onDispatched(allIds);
  }

  const inputClass = "w-full px-3 py-2 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 text-sm";

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === overlayRef.current && onClose()}
    >
      <div className="relative bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-black flex items-center justify-center">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-semibold text-white text-lg">Book Uber Delivery</h2>
              <p className="text-xs text-white/40 mt-0.5">
                {groups.length} delivery stop{groups.length !== 1 ? "s" : ""} · {assignments.length} item{assignments.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-white/40 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pickup card */}
        <div className="mx-6 mt-4 px-4 py-3 rounded-xl bg-[hsl(285,18%,15%)] border border-white/8 flex items-start gap-3">
          <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center mt-0.5 flex-shrink-0">
            <div className="w-2 h-2 rounded-full bg-primary" />
          </div>
          <div>
            <p className="text-xs text-white/40 font-medium uppercase tracking-wide mb-0.5">Pickup</p>
            <p className="text-sm font-semibold text-white">{PICKUP_NAME}</p>
            <p className="text-xs text-white/50">{PICKUP_ADDR}</p>
            <p className="text-xs text-white/40">{PICKUP_PHONE}</p>
          </div>
        </div>

        {/* API not configured banner */}
        {configured === false && (
          <div className="mx-6 mt-3 px-4 py-3 rounded-xl bg-amber-900/20 border border-amber-700/30 text-xs text-amber-200/80">
            <p className="font-semibold mb-1">Uber API not configured</p>
            <p className="text-amber-200/60">
              Set <code className="bg-black/30 px-1 rounded">UBER_CLIENT_ID</code>, <code className="bg-black/30 px-1 rounded">UBER_CLIENT_SECRET</code> and <code className="bg-black/30 px-1 rounded">UBER_CUSTOMER_ID</code> in your environment to enable one-click booking. Until then, use the "Open in Uber" button to book manually.
            </p>
          </div>
        )}

        {/* Delivery cards */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {configured === null && (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 text-white/30 animate-spin" />
            </div>
          )}
          {configured !== null && groups.length === 0 && (
            <div className="text-center py-8 text-white/40 text-sm">
              No sellers with addresses found in selected items
            </div>
          )}
          {configured !== null && groups.map((g) => (
            <div key={g.sellerId} className={cn(
              "rounded-xl border p-4 space-y-3 transition-colors",
              g.status === "booked" ? "border-emerald-800/50 bg-emerald-900/10" :
              g.status === "error"  ? "border-red-800/50 bg-red-900/10" :
              "border-white/8 bg-[hsl(285,18%,14%)]"
            )}>
              {/* Dropoff header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mt-0.5 flex-shrink-0">
                    <div className="w-2 h-2 rounded-sm bg-white/40" />
                  </div>
                  <div>
                    <p className="text-xs text-white/40 font-medium uppercase tracking-wide mb-0.5">Drop-off</p>
                    <p className="text-sm font-semibold text-white">{g.sellerName}</p>
                    <p className="text-xs text-white/50 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3" /> {g.address}
                    </p>
                    {g.sellerPhone && (
                      <p className="text-xs text-white/40 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3" /> {g.sellerPhone}
                      </p>
                    )}
                  </div>
                </div>

                {/* Status badge */}
                {g.status === "booked" && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-emerald-300 bg-emerald-900/30 px-2 py-1 rounded-lg border border-emerald-800/40 flex-shrink-0">
                    <CheckCircle className="w-3.5 h-3.5" /> Booked
                  </span>
                )}
                {g.status === "error" && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-red-300 bg-red-900/30 px-2 py-1 rounded-lg border border-red-800/40 flex-shrink-0">
                    <AlertCircle className="w-3.5 h-3.5" /> Failed
                  </span>
                )}
              </div>

              {/* Items */}
              <div className="flex flex-wrap gap-1.5">
                {g.assignments.map(a => (
                  <span key={a.id} className="inline-flex items-center gap-1 text-[11px] bg-white/5 text-white/60 px-2 py-0.5 rounded-md border border-white/8">
                    <Package className="w-3 h-3" />
                    {a.wig?.name} · {a.wig?.color} · {a.wig?.size}
                  </span>
                ))}
              </div>

              {/* Quote result */}
              {g.quote && (
                <div className="flex items-center gap-2 text-xs text-white/60 bg-white/5 rounded-lg px-3 py-2">
                  <span className="text-white font-semibold">{fmtFee(g.quote.fee, g.quote.currency)}</span>
                  <span>·</span>
                  <span>~{Math.round(g.quote.eta / 60)} min</span>
                </div>
              )}

              {/* Error */}
              {g.error && (
                <p className="text-xs text-red-300/80 bg-red-900/20 rounded-lg px-3 py-2">{g.error}</p>
              )}

              {/* Tracking link (after booking) */}
              {g.trackingUrl && (
                <a
                  href={g.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-blue-300 hover:text-blue-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Track this delivery
                </a>
              )}

              {/* Actions */}
              {g.status !== "booked" && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {configured && !g.quote && g.status !== "quoting" && (
                    <button
                      onClick={() => handleGetQuote(g)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 text-white/60 border border-white/10 hover:bg-white/10 hover:text-white transition-colors flex items-center gap-1.5"
                    >
                      Get Quote
                    </button>
                  )}
                  {g.status === "quoting" && (
                    <span className="px-3 py-1.5 text-xs text-white/40 flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Getting quote…
                    </span>
                  )}
                  {configured && (
                    <button
                      onClick={() => handleBook(g)}
                      disabled={g.status === "booking"}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-black text-white hover:bg-black/80 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {g.status === "booking"
                        ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Booking…</>
                        : <><Car className="w-3.5 h-3.5" /> Book Uber</>
                      }
                    </button>
                  )}
                  <a
                    href={uberDeepLink(g.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-white/10 text-white/50 hover:text-white hover:border-white/20 transition-colors flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {configured ? "Open in Uber App" : "Book in Uber App"}
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/8 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white/50 hover:text-white hover:bg-white/5 border border-white/10 transition-colors"
          >
            Cancel
          </button>
          <div className="flex items-center gap-2">
            {!allBooked && (
              <button
                onClick={handleDispatchManual}
                disabled={dispatchingManual}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white/60 hover:text-white border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                {dispatchingManual ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Dispatch without Uber
              </button>
            )}
            {someBooked && (
              <button
                onClick={handleDoneBooked}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-900/40 text-emerald-300 border border-emerald-800/40 hover:bg-emerald-900/60 transition-colors flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4" />
                Done — Dispatch{allBooked ? " All" : ` ${bookedIds.length}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
