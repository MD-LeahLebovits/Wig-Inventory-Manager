import React, { useMemo } from "react";
import { X, MapPin, Package, Phone, Truck } from "lucide-react";
import type { Assignment } from "@workspace/api-client-react";

interface CourierModalProps {
  assignments: Assignment[];
  onClose: () => void;
}

function parseZip(address: string | undefined | null): string {
  if (!address) return "Unknown";
  const match = address.match(/\b(\d{5})(?:-\d{4})?\b/);
  return match ? match[1] : "Unknown";
}

function parseCity(address: string | undefined | null): string {
  if (!address) return "";
  const parts = address.split(",");
  if (parts.length >= 2) return parts[parts.length - 2].trim();
  return "";
}

interface SellerGroup {
  zip: string;
  city: string;
  assignments: Assignment[];
}

export function CourierModal({ assignments, onClose }: CourierModalProps) {
  const groups = useMemo<SellerGroup[]>(() => {
    const map = new Map<string, SellerGroup>();
    for (const a of assignments) {
      const addr = a.seller?.workAddress || a.seller?.homeAddress;
      const zip = parseZip(addr);
      const city = parseCity(addr);
      if (!map.has(zip)) {
        map.set(zip, { zip, city, assignments: [] });
      }
      map.get(zip)!.assignments.push(a);
    }
    return Array.from(map.values()).sort((a, b) =>
      b.assignments.length - a.assignments.length
    );
  }, [assignments]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl mx-4">
        <div className="flex items-center justify-between p-6 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/20">
              <Truck className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Courier Dispatch Plan</h2>
              <p className="text-sm text-white/50">
                {assignments.length} shipment{assignments.length !== 1 ? "s" : ""} across {groups.length} area{groups.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-5">
          {groups.map((group) => (
            <div
              key={group.zip}
              className="border border-white/10 rounded-xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 bg-[hsl(260,18%,16%)]">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary" />
                  <span className="font-semibold text-white text-sm">
                    {group.zip === "Unknown" ? "No ZIP on File" : `ZIP ${group.zip}`}
                    {group.city && group.zip !== "Unknown" && (
                      <span className="text-white/50 font-normal ml-1">— {group.city}</span>
                    )}
                  </span>
                </div>
                <span className="text-xs bg-primary/20 text-primary px-2.5 py-1 rounded-full font-semibold">
                  {group.assignments.length} stop{group.assignments.length !== 1 ? "s" : ""}
                </span>
              </div>

              <div className="divide-y divide-white/5">
                {group.assignments.map((a) => {
                  const sellerName = a.seller?.name ?? "Unknown Seller";
                  const addr = a.seller?.workAddress || a.seller?.homeAddress;
                  const phone = a.seller?.phone;

                  return (
                    <div key={a.id} className="flex items-start gap-3 px-4 py-3">
                      <div className="p-1.5 rounded-lg bg-white/5 flex-shrink-0 mt-0.5">
                        <Package className="w-3.5 h-3.5 text-white/50" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white">{sellerName}</p>
                        {a.wig && (
                          <p className="text-xs text-white/50 mt-0.5">
                            {a.wig.name} · {a.wig.color} · {a.wig.size}
                          </p>
                        )}
                        {addr && (
                          <p className="text-xs text-white/40 mt-0.5 truncate">{addr}</p>
                        )}
                      </div>
                      {phone && (
                        <a
                          href={`tel:${phone}`}
                          className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors flex-shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {phone}
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {groups.length === 0 && (
            <div className="text-center py-12 text-white/40">
              <Truck className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No shipments selected.</p>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-white/10 flex-shrink-0">
          <p className="text-xs text-white/30 mb-3">
            Stops are grouped by ZIP code. Nearby ZIPs may be combined into a single courier run.
          </p>
          <div className="flex gap-3 justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white/60 hover:text-white hover:bg-white/5 border border-white/10 transition-colors"
            >
              Close
            </button>
            <button
              onClick={() => window.print()}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-primary/20 text-primary hover:bg-primary/30 border border-primary/30 transition-colors"
            >
              Print Dispatch Sheet
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
