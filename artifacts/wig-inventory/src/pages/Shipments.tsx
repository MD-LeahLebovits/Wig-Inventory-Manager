import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Package, Plus, Printer, ChevronDown, ChevronRight, Loader2,
  CheckCircle2, Clock, X, RefreshCw, Barcode
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ShipmentItem {
  id: number;
  barcode: string;
  received_at: string | null;
  wig_id: string | null;
}

interface Shipment {
  id: number;
  style: string;
  color: string;
  size: string;
  quantity: number;
  selling_price: string | null;
  cost_price: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  total_items: number;
  received_items: number;
  items?: ShipmentItem[];
}

const inputClass =
  "w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all";

function BarcodeLabel({ barcode, style, color, size }: { barcode: string; style: string; color: string; size: string }) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;
    import("jsbarcode").then((mod) => {
      const JsBarcode = mod.default;
      try {
        JsBarcode(svgRef.current, barcode, {
          format: "CODE128",
          width: 1.8,
          height: 50,
          displayValue: true,
          fontSize: 11,
          margin: 4,
          background: "#ffffff",
          lineColor: "#000000",
        });
      } catch { /* ignore */ }
    });
  }, [barcode]);

  return (
    <div
      className="label-item border border-gray-300 rounded p-2 flex flex-col items-center bg-white text-black"
      style={{ width: "220px", pageBreakInside: "avoid" }}
    >
      <p className="text-[10px] font-bold text-center leading-tight mb-1" style={{ color: "#000" }}>
        natureal Paris
      </p>
      <p className="text-[9px] text-center leading-tight mb-1" style={{ color: "#333" }}>
        {style} · {color} · Size {size}
      </p>
      <svg ref={svgRef} className="w-full" />
    </div>
  );
}

function PrintLabelsModal({ shipment, onClose }: { shipment: Shipment & { items: ShipmentItem[] }; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm print:bg-white print:fixed print:inset-0 print:z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl mx-4 max-h-[90vh] flex flex-col print:shadow-none print:rounded-none print:max-h-none print:max-w-none print:w-full print:h-full">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 print:hidden">
          <div>
            <h3 className="font-bold text-gray-900 text-lg">Barcode Labels</h3>
            <p className="text-sm text-gray-500">{shipment.style} · {shipment.color} · Size {shipment.size} — {shipment.items.length} labels</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 transition-colors"
            >
              <Printer className="w-4 h-4" /> Print Labels
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div
          className="flex-1 overflow-auto p-6 print:p-4 print:overflow-visible"
          id="label-sheet"
        >
          <div className="flex flex-wrap gap-3 print:gap-2">
            {shipment.items.map((item) => (
              <BarcodeLabel
                key={item.id}
                barcode={item.barcode}
                style={shipment.style}
                color={shipment.color}
                size={shipment.size}
              />
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body > *:not(.fixed) { display: none !important; }
          .print\\:hidden { display: none !important; }
          .label-item { break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}

function CreateShipmentModal({ onClose, onCreated }: { onClose: () => void; onCreated: (s: Shipment & { items: ShipmentItem[] }) => void }) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    style: "",
    color: "",
    size: "",
    quantity: "1",
    sellingPrice: "",
    costPrice: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qty = parseInt(form.quantity);
    if (!form.style || !form.color || !form.size || isNaN(qty) || qty < 1) {
      toast({ title: "Missing fields", description: "Style, color, size, and quantity are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${BASE}/api/shipments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          style: form.style,
          color: form.color,
          size: form.size,
          quantity: qty,
          sellingPrice: form.sellingPrice ? parseFloat(form.sellingPrice) : null,
          costPrice: form.costPrice ? parseFloat(form.costPrice) : null,
          notes: form.notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      onCreated(data);
      toast({ title: "Shipment created!", description: `${qty} barcode${qty !== 1 ? "s" : ""} generated. Ready to print.` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-2xl w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h3 className="font-display text-xl text-white/90">New Incoming Shipment</h3>
            <p className="text-sm text-white/50 mt-0.5">Generate barcodes for a new wig order</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-white/40 hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-white/50 mb-1.5">Style / Wig Name <span className="text-red-400">*</span></label>
              <input
                required
                value={form.style}
                onChange={(e) => setForm((f) => ({ ...f, style: e.target.value }))}
                placeholder="e.g. Brittany, Charlie, Blake"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/50 mb-1.5">Color <span className="text-red-400">*</span></label>
              <input
                required
                value={form.color}
                onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                placeholder="e.g. Caramel, Blonde"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/50 mb-1.5">Size <span className="text-red-400">*</span></label>
              <input
                required
                value={form.size}
                onChange={(e) => setForm((f) => ({ ...f, size: e.target.value }))}
                placeholder="e.g. 50, 54, 56"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/50 mb-1.5">Quantity <span className="text-red-400">*</span></label>
              <input
                required
                type="number"
                min="1"
                max="200"
                value={form.quantity}
                onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/50 mb-1.5">Selling Price ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 450"
                value={form.sellingPrice}
                onChange={(e) => setForm((f) => ({ ...f, sellingPrice: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-white/50 mb-1.5">Notes</label>
              <textarea
                rows={2}
                placeholder="Any notes for this shipment…"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                className={inputClass + " resize-none"}
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl bg-white/5 text-white/60 text-sm font-medium hover:bg-white/10 transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Barcode className="w-4 h-4" />}
              {saving ? "Generating barcodes…" : `Generate ${form.quantity || "0"} Barcodes`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ShipmentRow({ shipment, onPrint }: { shipment: Shipment; onPrint: (s: Shipment & { items: ShipmentItem[] }) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState<(Shipment & { items: ShipmentItem[] }) | null>(null);
  const [loading, setLoading] = useState(false);

  const received = shipment.received_items ?? 0;
  const total = shipment.total_items ?? shipment.quantity;
  const pct = total > 0 ? Math.round((received / total) * 100) : 0;
  const allReceived = received === total;

  async function loadDetail() {
    if (detail) {
      setExpanded((v) => !v);
      return;
    }
    setLoading(true);
    setExpanded(true);
    try {
      const res = await fetch(`${BASE}/api/shipments/${shipment.id}`);
      const data = await res.json();
      setDetail(data);
    } finally {
      setLoading(false);
    }
  }

  async function handlePrint() {
    let d = detail;
    if (!d) {
      setLoading(true);
      try {
        const res = await fetch(`${BASE}/api/shipments/${shipment.id}`);
        d = await res.json();
        setDetail(d!);
      } finally {
        setLoading(false);
      }
    }
    if (d) onPrint(d);
  }

  return (
    <div className="bg-[hsl(285,18%,11%)] border border-white/8 rounded-2xl overflow-hidden">
      <div className="flex items-center gap-4 px-5 py-4">
        <button onClick={loadDetail} className="text-white/40 hover:text-white/80 transition-colors">
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-white/90">{shipment.style}</p>
            <span className="text-white/40 text-sm">·</span>
            <p className="text-white/60 text-sm">{shipment.color}</p>
            <span className="text-white/40 text-sm">·</span>
            <p className="text-white/60 text-sm">Size {shipment.size}</p>
          </div>
          <div className="flex items-center gap-4 mt-1.5">
            <div className="flex items-center gap-2 flex-1 max-w-48">
              <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${allReceived ? "bg-emerald-400" : "bg-primary"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-xs text-white/50 tabular-nums whitespace-nowrap">
                {received}/{total} received
              </span>
            </div>
            {shipment.selling_price && (
              <span className="text-xs text-white/40">${parseFloat(shipment.selling_price).toFixed(0)} ea.</span>
            )}
            <span className="text-xs text-white/30">{new Date(shipment.created_at).toLocaleDateString()}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {allReceived ? (
            <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Complete
            </span>
          ) : (
            <span className="flex items-center gap-1 text-xs text-amber-400 font-medium">
              <Clock className="w-3.5 h-3.5" /> Pending
            </span>
          )}
          <button
            onClick={handlePrint}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[hsl(285,18%,20%)] border border-white/10 text-white/70 hover:text-white hover:border-white/20 text-xs font-semibold transition-colors"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
            Print Labels
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-white/5 px-5 py-3">
          {loading && !detail && (
            <div className="flex items-center justify-center py-4 text-white/40">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading items…
            </div>
          )}
          {detail && (
            <div className="flex flex-wrap gap-2">
              {detail.items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono border ${
                    item.received_at
                      ? "bg-emerald-900/20 border-emerald-800/40 text-emerald-300"
                      : "bg-white/5 border-white/8 text-white/50"
                  }`}
                >
                  {item.received_at ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                  ) : (
                    <Barcode className="w-3 h-3 text-white/30 flex-shrink-0" />
                  )}
                  {item.barcode}
                  {item.received_at && (
                    <span className="text-emerald-500/70 text-[10px] ml-1">
                      {new Date(item.received_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Shipments() {
  const { toast } = useToast();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [printTarget, setPrintTarget] = useState<(Shipment & { items: ShipmentItem[] }) | null>(null);

  const fetchShipments = useCallback(() => {
    setLoading(true);
    fetch(`${BASE}/api/shipments`)
      .then((r) => r.json())
      .then(setShipments)
      .catch(() => toast({ title: "Failed to load shipments", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => { fetchShipments(); }, [fetchShipments]);

  function handleCreated(shipment: Shipment & { items: ShipmentItem[] }) {
    setShipments((prev) => [shipment, ...prev]);
    setShowCreate(false);
    setPrintTarget(shipment);
  }

  const pending = shipments.filter((s) => s.status !== "received").length;
  const complete = shipments.filter((s) => s.status === "received").length;

  return (
    <>
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-display font-bold text-white/90">Incoming Shipments</h1>
          <p className="text-white/50 mt-1">Create shipments, print barcode labels, and track received wigs.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={fetchShipments} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 text-white/60 text-sm border border-white/10 hover:bg-white/10 transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity shadow-md shadow-primary/20"
          >
            <Plus className="w-4 h-4" /> New Shipment
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-[hsl(285,18%,11%)] border border-white/8 rounded-2xl p-5">
          <p className="text-3xl font-bold text-white/90">{shipments.length}</p>
          <p className="text-sm text-white/50 mt-1">Total Shipments</p>
        </div>
        <div className="bg-[hsl(285,18%,11%)] border border-white/8 rounded-2xl p-5">
          <p className="text-3xl font-bold text-amber-400">{pending}</p>
          <p className="text-sm text-white/50 mt-1">Pending Arrival</p>
        </div>
        <div className="bg-[hsl(285,18%,11%)] border border-white/8 rounded-2xl p-5">
          <p className="text-3xl font-bold text-emerald-400">{complete}</p>
          <p className="text-sm text-white/50 mt-1">Fully Received</p>
        </div>
      </div>

      {/* Info callout */}
      <div className="mb-6 bg-primary/8 border border-primary/20 rounded-xl px-5 py-3 flex items-start gap-3">
        <Barcode className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
        <p className="text-sm text-white/70">
          Create a shipment to pre-generate barcodes. Print the label sheet and attach labels to wigs as they arrive.
          Then scan each barcode on the <strong className="text-white/90">Scan Wig</strong> page — the wig will be added to inventory automatically.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-white/40">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      ) : shipments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-white/40">
          <Package className="w-12 h-12 mb-4 opacity-30" />
          <p className="text-sm font-medium">No shipments yet</p>
          <p className="text-xs text-white/30 mt-1">Create your first shipment to generate barcode labels</p>
          <button
            onClick={() => setShowCreate(true)}
            className="mt-5 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" /> Create First Shipment
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {shipments.map((s) => (
            <ShipmentRow key={s.id} shipment={s} onPrint={setPrintTarget} />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateShipmentModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />
      )}

      {printTarget && (
        <PrintLabelsModal shipment={printTarget} onClose={() => setPrintTarget(null)} />
      )}
    </>
  );
}
