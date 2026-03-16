import React, { useState, useMemo, useCallback } from "react";
import {
  Truck, Search, X, Package, Send, CheckCheck, ExternalLink,
  Phone, StickyNote, Edit3, RefreshCw, MapPin, ChevronDown, ChevronUp,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAssignments,
  useUpdateAssignmentStatus,
  getGetAssignmentsQueryKey,
  getGetDashboardStatsQueryKey,
  type Assignment,
} from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type TrackingType = "ups" | "courier";

interface TrackingInfo {
  assignmentId: string;
  trackingType?: TrackingType;
  trackingNumber?: string;
  courierName?: string;
  courierContact?: string;
  trackingUrl?: string;
  notes?: string;
  lastStatus?: string;
  lastCheckedAt?: string;
}

interface CheckResult {
  trackingType: string;
  status: string;
  delivered: boolean;
  autoMarkedReceived: boolean;
}

async function fetchTracking(id: string): Promise<TrackingInfo | null> {
  const res = await fetch(`${API_BASE}/api/tracking/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) return null;
  return res.json();
}

async function saveTracking(id: string, data: Partial<TrackingInfo>): Promise<TrackingInfo> {
  const res = await fetch(`${API_BASE}/api/tracking/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      trackingType: data.trackingType,
      trackingNumber: data.trackingNumber,
      courierName: data.courierName,
      courierContact: data.courierContact,
      trackingUrl: data.trackingUrl,
      notes: data.notes,
    }),
  });
  if (!res.ok) throw new Error("Failed to save tracking info");
  return res.json();
}

async function checkStatus(id: string): Promise<CheckResult> {
  const res = await fetch(`${API_BASE}/api/tracking/${id}/check`, { method: "POST" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to check status");
  }
  return res.json();
}

function UpsLogo() {
  return (
    <span className="inline-flex items-center justify-center w-5 h-5 rounded text-[9px] font-black bg-amber-400 text-amber-900 flex-shrink-0">
      UPS
    </span>
  );
}

function CourierIcon() {
  return <Truck className="w-4 h-4 text-blue-400 flex-shrink-0" />;
}

function TrackingPanel({
  assignment,
  onClose,
  onSaved,
  onReceived,
}: {
  assignment: Assignment;
  onClose: () => void;
  onSaved: (t: TrackingInfo) => void;
  onReceived: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [trackingInfo, setTrackingInfo] = useState<TrackingInfo | null>(null);
  const [type, setType] = useState<TrackingType>("ups");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [courierName, setCourierName] = useState("");
  const [courierContact, setCourierContact] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [checkResult, setCheckResult] = useState<CheckResult | null>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    fetchTracking(assignment.id).then((info) => {
      if (info) {
        setTrackingInfo(info);
        setType(info.trackingType ?? "ups");
        setTrackingNumber(info.trackingNumber ?? "");
        setCourierName(info.courierName ?? "");
        setCourierContact(info.courierContact ?? "");
        setTrackingUrl(info.trackingUrl ?? "");
        setNotes(info.notes ?? "");
      }
      setLoading(false);
    });
  }, [assignment.id]);

  async function handleSave() {
    setSaving(true);
    try {
      const saved = await saveTracking(assignment.id, {
        trackingType: type,
        trackingNumber: trackingNumber || undefined,
        courierName: courierName || undefined,
        courierContact: courierContact || undefined,
        trackingUrl: trackingUrl || undefined,
        notes: notes || undefined,
      });
      setTrackingInfo(saved);
      onSaved(saved);
      toast({ title: "Tracking saved", description: "Tracking info updated." });
    } catch {
      toast({ title: "Error", description: "Failed to save tracking info.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleCheck() {
    setChecking(true);
    setCheckResult(null);
    try {
      const result = await checkStatus(assignment.id);
      setCheckResult(result);
      if (result.autoMarkedReceived) {
        toast({ title: "Auto-marked received!", description: "UPS confirmed delivery — assignment marked as received." });
        onReceived();
      } else if (result.status === "UPS_CREDENTIALS_NOT_CONFIGURED") {
        toast({
          title: "UPS API not configured",
          description: "Set UPS_CLIENT_ID and UPS_CLIENT_SECRET in environment variables to enable auto-checking.",
          variant: "destructive",
        });
      } else {
        toast({ title: "Status checked", description: result.status });
      }
    } catch (err: any) {
      toast({ title: "Check failed", description: err.message, variant: "destructive" });
    } finally {
      setChecking(false);
    }
  }

  const upsTrackUrl = `https://www.ups.com/track?tracknum=${trackingNumber}&loc=en_US`;

  const inputClass = "w-full px-3 py-2 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all";

  return (
    <div className="bg-[hsl(285,18%,11%)] border border-primary/20 rounded-2xl p-4 space-y-4">
      {loading ? (
        <div className="text-white/30 text-sm text-center py-4">Loading…</div>
      ) : (
        <>
          {/* Type selector */}
          <div className="flex gap-2">
            <button
              onClick={() => setType("ups")}
              className={cn(
                "flex items-center gap-2 flex-1 justify-center py-2 rounded-xl text-sm font-semibold border transition-all",
                type === "ups"
                  ? "bg-amber-400/10 text-amber-300 border-amber-400/30"
                  : "text-white/40 border-white/10 hover:border-white/20"
              )}
            >
              <UpsLogo /> UPS Shipping
            </button>
            <button
              onClick={() => setType("courier")}
              className={cn(
                "flex items-center gap-2 flex-1 justify-center py-2 rounded-xl text-sm font-semibold border transition-all",
                type === "courier"
                  ? "bg-blue-900/30 text-blue-300 border-blue-500/30"
                  : "text-white/40 border-white/10 hover:border-white/20"
              )}
            >
              <Truck className="w-4 h-4" /> Courier / Uber
            </button>
          </div>

          {/* UPS fields */}
          {type === "ups" && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-white/50 mb-1 font-medium">UPS Tracking Number</label>
                <input
                  type="text"
                  placeholder="e.g. 1Z999AA10123456784"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value.toUpperCase())}
                  className={inputClass}
                />
              </div>
              {trackingInfo?.lastStatus && (
                <div className="text-xs text-white/50 bg-white/5 rounded-lg px-3 py-2">
                  Last status: <span className="text-white/80">{trackingInfo.lastStatus}</span>
                  {trackingInfo.lastCheckedAt && (
                    <span className="ml-2 text-white/30">· checked {formatDate(trackingInfo.lastCheckedAt)}</span>
                  )}
                </div>
              )}
              {checkResult && !checkResult.autoMarkedReceived && (
                <div className={cn(
                  "text-xs rounded-lg px-3 py-2",
                  checkResult.delivered ? "bg-emerald-900/30 text-emerald-300" : "bg-white/5 text-white/60"
                )}>
                  {checkResult.status}
                </div>
              )}
            </div>
          )}

          {/* Courier fields */}
          {type === "courier" && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-white/50 mb-1 font-medium">Courier / Driver Name</label>
                <input
                  type="text"
                  placeholder="e.g. John (Uber)"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs text-white/50 mb-1 font-medium">Contact / Phone</label>
                <input
                  type="text"
                  placeholder="Phone number or Uber trip ID"
                  value={courierContact}
                  onChange={(e) => setCourierContact(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs text-white/50 mb-1 font-medium">Tracking Link (optional)</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={trackingUrl}
                  onChange={(e) => setTrackingUrl(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs text-white/50 mb-1 font-medium">Notes (optional)</label>
            <input
              type="text"
              placeholder="Any extra info…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-sm shadow-primary/20"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <StickyNote className="w-3.5 h-3.5" />}
              Save Tracking
            </button>

            {type === "ups" && trackingNumber && (
              <>
                <a
                  href={upsTrackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400/10 text-amber-300 border border-amber-400/20 hover:bg-amber-400/20 transition-colors flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Track on UPS
                </a>
                <button
                  onClick={handleCheck}
                  disabled={checking}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 text-white/60 border border-white/10 hover:border-white/20 hover:text-white transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  {checking ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Check Status
                </button>
              </>
            )}

            {type === "courier" && courierContact && (
              <a
                href={`tel:${courierContact.replace(/\D/g, "")}`}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-900/20 text-blue-300 border border-blue-800/30 hover:bg-blue-900/40 transition-colors flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                Call Courier
              </a>
            )}

            {type === "courier" && trackingUrl && (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-900/20 text-blue-300 border border-blue-800/30 hover:bg-blue-900/40 transition-colors flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Tracker
              </a>
            )}

            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white/30 hover:text-white/60 border border-white/10 hover:border-white/20 transition-colors"
            >
              Close
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function Dispatched() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: allAssignments, isLoading } = useGetAssignments();
  const updateStatus = useUpdateAssignmentStatus();

  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [trackingCache, setTrackingCache] = useState<Record<string, TrackingInfo>>({});
  const [markingId, setMarkingId] = useState<string | null>(null);

  const dispatched = useMemo(
    () => (allAssignments || []).filter((a) => a.status === "dispatched"),
    [allAssignments]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return dispatched;
    return dispatched.filter((a) => {
      const wigMatch = `${a.wig?.name} ${a.wig?.color} ${a.wig?.size}`.toLowerCase().includes(q);
      const sellerMatch = (a.seller?.name ?? "").toLowerCase().includes(q);
      return wigMatch || sellerMatch;
    });
  }, [dispatched, searchQuery]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  }, []);

  async function handleMarkReceived(id: string) {
    setMarkingId(id);
    try {
      await updateStatus.mutateAsync({ id, data: { status: "assigned" } });
      queryClient.invalidateQueries({ queryKey: getGetAssignmentsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
      setExpandedId(null);
      toast({ title: "Marked as received", description: "Assignment is now active." });
    } catch {
      toast({ title: "Error", description: "Failed to update status.", variant: "destructive" });
    } finally {
      setMarkingId(null);
    }
  }

  function getTrackingBadge(a: Assignment) {
    const t = trackingCache[a.id];
    if (!t?.trackingType) return null;
    if (t.trackingType === "ups") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400/10 text-amber-300 border border-amber-400/20">
          <span className="text-[8px] font-black">UPS</span>
          {t.trackingNumber ? t.trackingNumber.slice(-6) : "No #"}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-900/20 text-blue-300 border border-blue-800/30">
        <Truck className="w-2.5 h-2.5" />
        {t.courierName || "Courier"}
      </span>
    );
  }

  return (
    <Layout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-900/30">
              <Send className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Dispatched Shipments</h1>
              <p className="text-sm text-white/50 mt-0.5">
                {dispatched.length} package{dispatched.length !== 1 ? "s" : ""} in transit
              </p>
            </div>
          </div>

          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input
              type="text"
              placeholder="Search wig or seller…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-[hsl(285,18%,15%)] border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-primary/50"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-white/40">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400"></span> UPS tracking
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-400"></span> Courier / Uber
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCheck className="w-3.5 h-3.5 text-emerald-400" /> Mark as received when delivered
          </span>
        </div>

        {/* Table */}
        <div className="bg-[hsl(285,18%,11%)] border border-white/8 rounded-2xl overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center h-48 text-white/40">
              <Package className="w-8 h-8 animate-pulse" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-white/40">
              <Send className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">
                {searchQuery ? "No matches found" : "No packages currently in transit"}
              </p>
              {!searchQuery && (
                <p className="text-xs mt-1 text-white/30">Dispatch items from the Pending Shipments page</p>
              )}
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {filtered.map((a) => {
                const isExpanded = expandedId === a.id;
                const isMarking = markingId === a.id;
                const badge = getTrackingBadge(a);

                return (
                  <div key={a.id} className="transition-colors">
                    {/* Row */}
                    <div className={cn(
                      "grid grid-cols-[1fr_1fr_1.2fr_auto] gap-4 items-center px-5 py-4 hover:bg-white/[0.02] transition-colors",
                      isExpanded && "bg-primary/5"
                    )}>
                      {/* Wig */}
                      <div>
                        {a.wig ? (
                          <>
                            <p className="font-medium text-white text-sm">{a.wig.name}</p>
                            <p className="text-xs text-white/40 mt-0.5">{a.wig.color} · {a.wig.size}</p>
                          </>
                        ) : <span className="text-white/30 text-sm">—</span>}
                      </div>

                      {/* Seller + tracking badge */}
                      <div>
                        {a.seller ? (
                          <>
                            <p className="font-medium text-white text-sm">{a.seller.name}</p>
                            <div className="flex items-center gap-2 mt-1">
                              {badge ?? (
                                <span className="text-[10px] text-white/30">No tracking</span>
                              )}
                            </div>
                          </>
                        ) : <span className="text-white/30 text-sm">—</span>}
                      </div>

                      {/* Address + date */}
                      <div>
                        {a.seller?.workAddress && (
                          <p className="text-xs text-white/50 truncate flex items-center gap-1">
                            <MapPin className="w-3 h-3 flex-shrink-0" />
                            {a.seller.workAddress}
                          </p>
                        )}
                        <p className="text-xs text-white/30 mt-0.5">Dispatched {formatDate(a.updatedAt ?? a.assignedAt)}</p>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleMarkReceived(a.id)}
                          disabled={isMarking}
                          className="px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-white hover:bg-emerald-400 active:scale-95 transition-all shadow-md shadow-emerald-900/50 flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ring-1 ring-emerald-400/40"
                        >
                          {isMarking
                            ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            : <CheckCheck className="w-3.5 h-3.5" />}
                          Mark as Received
                        </button>
                        <button
                          onClick={() => toggleExpand(a.id)}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5",
                            isExpanded
                              ? "bg-primary/10 text-primary border-primary/20"
                              : "bg-[hsl(285,18%,20%)] text-white/60 border-white/10 hover:text-white hover:border-white/20"
                          )}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Track
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>

                    {/* Expanded tracking panel */}
                    {isExpanded && (
                      <div className="px-5 pb-4">
                        <TrackingPanel
                          assignment={a}
                          onClose={() => setExpandedId(null)}
                          onSaved={(t) => setTrackingCache((prev) => ({ ...prev, [a.id]: t }))}
                          onReceived={() => handleMarkReceived(a.id)}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
