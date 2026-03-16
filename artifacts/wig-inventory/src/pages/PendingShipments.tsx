import React, { useEffect, useRef, useState, useMemo } from "react";
import {
  Clock, Printer, Truck, Search, X, Package, ChevronDown, Send, Car,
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
import { ShippingLabelModal } from "@/components/ShippingLabelModal";
import { CourierModal } from "@/components/CourierModal";
import { UberBookingModal } from "@/components/UberBookingModal";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";

type AddressType = "work" | "home";

function SplitDispatchButton({
  onDispatch,
  onUber,
  disabled,
  label = "Dispatch",
  count,
}: {
  onDispatch: () => void;
  onUber: () => void;
  disabled?: boolean;
  label?: string;
  count?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative flex items-stretch">
      <button
        onClick={onDispatch}
        disabled={disabled}
        className="pl-3 pr-2.5 py-1.5 rounded-l-lg text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-2 transition-colors disabled:opacity-50 shadow-sm shadow-primary/20 border-r border-primary-foreground/20"
      >
        <Send className="w-4 h-4" />
        {label}{count !== undefined ? ` (${count})` : ""}
      </button>
      <button
        onClick={() => setOpen(!open)}
        disabled={disabled}
        className="px-2 py-1.5 rounded-r-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm shadow-primary/20"
        aria-label="More dispatch options"
      >
        <ChevronDown className="w-4 h-4" />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1.5 z-50 min-w-[180px] bg-[hsl(285,18%,13%)] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
          <button
            onClick={() => { setOpen(false); onDispatch(); }}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-white/70 hover:text-white hover:bg-white/5 transition-colors"
          >
            <Send className="w-3.5 h-3.5 text-primary" />
            {label}{count !== undefined ? ` (${count})` : ""}
          </button>
          <div className="border-t border-white/8" />
          <button
            onClick={() => { setOpen(false); onUber(); }}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-white/70 hover:text-white hover:bg-white/5 transition-colors"
          >
            <Car className="w-3.5 h-3.5 text-black bg-white rounded-sm p-0.5" />
            Book Uber
          </button>
        </div>
      )}
    </div>
  );
}

function SmallSplitDispatchButton({
  onDispatch,
  onUber,
  disabled,
}: {
  onDispatch: () => void;
  onUber: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative flex items-stretch">
      <button
        onClick={onDispatch}
        disabled={disabled}
        className="pl-2.5 pr-2 py-1.5 rounded-l-lg text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 transition-colors disabled:opacity-50 shadow-sm shadow-primary/20 border-r border-primary-foreground/20"
      >
        <Send className="w-3.5 h-3.5" />
        Dispatch
      </button>
      <button
        onClick={() => setOpen(!open)}
        disabled={disabled}
        className="px-1.5 py-1.5 rounded-r-lg text-xs bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm shadow-primary/20"
        aria-label="More dispatch options"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1.5 z-50 min-w-[170px] bg-[hsl(285,18%,13%)] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
          <button
            onClick={() => { setOpen(false); onDispatch(); }}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
          >
            <Send className="w-3.5 h-3.5 text-primary" />
            Dispatch
          </button>
          <div className="border-t border-white/8" />
          <button
            onClick={() => { setOpen(false); onUber(); }}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
          >
            <Car className="w-3.5 h-3.5 text-black bg-white rounded-sm p-0.5" />
            Book Uber
          </button>
        </div>
      )}
    </div>
  );
}

export default function PendingShipments() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: allAssignments, isLoading } = useGetAssignments();
  const updateStatus = useUpdateAssignmentStatus();

  const [searchQuery, setSearchQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [labelTarget, setLabelTarget] = useState<Assignment | null>(null);
  const [showCourier, setShowCourier] = useState(false);
  const [addressType, setAddressType] = useState<Record<string, AddressType>>({});
  const [uberAssignments, setUberAssignments] = useState<Assignment[] | null>(null);

  const queue = useMemo(() => {
    return (allAssignments || []).filter((a) => a.status === "pending");
  }, [allAssignments]);

  const pendingCount = queue.length;

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return queue;
    return queue.filter((a) => {
      const wigMatch = `${a.wig?.name} ${a.wig?.color} ${a.wig?.size}`.toLowerCase().includes(q);
      const sellerMatch = (a.seller?.name ?? "").toLowerCase().includes(q);
      return wigMatch || sellerMatch;
    });
  }, [queue, searchQuery]);

  const allSelected = filtered.length > 0 && filtered.every((a) => selected.has(a.id));

  function toggleAll() {
    if (allSelected) {
      setSelected((prev) => {
        const next = new Set(prev);
        filtered.forEach((a) => next.delete(a.id));
        return next;
      });
    } else {
      setSelected((prev) => {
        const next = new Set(prev);
        filtered.forEach((a) => next.add(a.id));
        return next;
      });
    }
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function getAddress(a: Assignment): string | undefined {
    const type = addressType[a.id] ?? "work";
    return type === "work"
      ? (a.seller?.workAddress ?? a.seller?.homeAddress) ?? undefined
      : (a.seller?.homeAddress ?? a.seller?.workAddress) ?? undefined;
  }

  function toggleAddressType(id: string) {
    setAddressType((prev) => ({
      ...prev,
      [id]: (prev[id] ?? "work") === "work" ? "home" : "work",
    }));
  }

  async function handleMarkDispatched(ids: string[]) {
    const results = await Promise.allSettled(
      ids.map((id) =>
        updateStatus.mutateAsync({ id, data: { status: "dispatched" } })
      )
    );
    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.length - succeeded;
    queryClient.invalidateQueries({ queryKey: getGetAssignmentsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
    toast({
      title: failed === 0 ? "Dispatched!" : `${succeeded} dispatched, ${failed} failed`,
      description: failed === 0
        ? `${succeeded} shipment${succeeded !== 1 ? "s" : ""} marked as dispatched.`
        : "Some updates failed. Please retry.",
    });
  }

  function handleUberDispatched(ids: string[]) {
    setUberAssignments(null);
    handleMarkDispatched(ids);
  }

  const selectedAssignments = useMemo(
    () => filtered.filter((a) => selected.has(a.id)),
    [filtered, selected]
  );

  const hasSelected = selectedAssignments.length > 0;

  return (
    <Layout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-orange-900/30">
              <Clock className="w-5 h-5 text-orange-300" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Pending Shipments</h1>
              <p className="text-sm text-white/50 mt-0.5">
                {pendingCount} shipment{pendingCount !== 1 ? "s" : ""} awaiting dispatch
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

        {/* Bulk action bar */}
        {hasSelected && (
          <div className="flex items-center justify-between gap-4 flex-wrap px-4 py-3 bg-[hsl(285,18%,13%)] border border-primary/20 rounded-xl">
            <p className="text-sm text-white/70">
              <span className="font-semibold text-white">{selectedAssignments.length}</span>{" "}
              item{selectedAssignments.length !== 1 ? "s" : ""} selected
            </p>
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => setSelected(new Set())}
                className="px-3 py-1.5 rounded-lg text-sm font-semibold text-white/50 hover:text-white hover:bg-white/5 border border-white/10 transition-colors"
              >
                Clear
              </button>
              <button
                onClick={() => setShowCourier(true)}
                className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-primary/20 text-primary hover:bg-primary/30 border border-primary/30 flex items-center gap-2 transition-colors"
              >
                <Truck className="w-4 h-4" />
                Group for Courier
              </button>
              <SplitDispatchButton
                onDispatch={() => handleMarkDispatched(selectedAssignments.map((a) => a.id))}
                onUber={() => setUberAssignments(selectedAssignments)}
                disabled={updateStatus.isPending}
                label="Dispatch All"
                count={selectedAssignments.length}
              />
            </div>
          </div>
        )}

        {/* Table */}
        <div className="bg-[hsl(285,18%,11%)] border border-white/8 rounded-2xl overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center h-48 text-white/40">
              <Package className="w-8 h-8 animate-pulse" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-white/40">
              <Clock className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">
                {searchQuery ? "No matches found" : "No pending shipments — all clear!"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[hsl(285,20%,9%)] border-b border-white/8">
                  <tr>
                    <th className="px-4 py-3 text-left w-10">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        disabled={filtered.length === 0}
                        className="w-4 h-4 rounded accent-primary cursor-pointer disabled:opacity-30"
                      />
                    </th>
                    <th className="px-4 py-3 text-left text-white/50 font-medium">Wig / Item</th>
                    <th className="px-4 py-3 text-left text-white/50 font-medium">Seller</th>
                    <th className="px-4 py-3 text-left text-white/50 font-medium">Ship-to Address</th>
                    <th className="px-4 py-3 text-left text-white/50 font-medium">Created</th>
                    <th className="px-4 py-3 text-right text-white/50 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filtered.map((a) => {
                    const addrType = addressType[a.id] ?? "work";
                    const addr = getAddress(a);
                    const isChecked = selected.has(a.id);

                    return (
                      <tr
                        key={a.id}
                        className={`transition-colors ${
                          isChecked
                            ? "bg-primary/5 hover:bg-primary/8"
                            : "hover:bg-white/[0.02]"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleOne(a.id)}
                            className="w-4 h-4 rounded accent-primary cursor-pointer"
                          />
                        </td>

                        <td className="px-4 py-3">
                          {a.wig ? (
                            <div>
                              <p className="font-medium text-white">{a.wig.name}</p>
                              <p className="text-xs text-white/40 mt-0.5">
                                {a.wig.color} · {a.wig.size}
                              </p>
                            </div>
                          ) : (
                            <span className="text-white/30">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {a.seller ? (
                            <div>
                              <p className="font-medium text-white">{a.seller.name}</p>
                              {a.seller.phone && (
                                <p className="text-xs text-white/40 mt-0.5">{a.seller.phone}</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-white/30">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3 max-w-[220px]">
                          <div className="flex flex-col gap-1">
                            {addr ? (
                              <p className="text-xs text-white/70 leading-snug truncate" title={addr}>
                                {addr}
                              </p>
                            ) : (
                              <p className="text-xs text-white/30">No address on file</p>
                            )}
                            {(a.seller?.workAddress || a.seller?.homeAddress) && (
                              <button
                                onClick={() => toggleAddressType(a.id)}
                                className="flex items-center gap-1 text-[11px] text-primary/70 hover:text-primary transition-colors w-fit"
                              >
                                <ChevronDown className="w-3 h-3" />
                                {addrType === "work" ? "Use home address" : "Use work address"}
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-white/40 text-xs whitespace-nowrap">
                          {formatDate(a.assignedAt)}
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 justify-end flex-wrap">
                            <button
                              onClick={() => setLabelTarget(a)}
                              className="px-3 py-1.5 bg-[hsl(285,18%,20%)] text-white/70 hover:text-white border border-white/10 hover:border-white/20 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Label
                            </button>

                            <SmallSplitDispatchButton
                              onDispatch={() => handleMarkDispatched([a.id])}
                              onUber={() => setUberAssignments([a])}
                              disabled={updateStatus.isPending}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {labelTarget && (
        <ShippingLabelModal
          assignment={labelTarget}
          onClose={() => setLabelTarget(null)}
        />
      )}

      {showCourier && (
        <CourierModal
          assignments={selectedAssignments}
          onClose={() => setShowCourier(false)}
        />
      )}

      {uberAssignments && (
        <UberBookingModal
          assignments={uberAssignments}
          onClose={() => setUberAssignments(null)}
          onDispatched={handleUberDispatched}
        />
      )}
    </Layout>
  );
}
