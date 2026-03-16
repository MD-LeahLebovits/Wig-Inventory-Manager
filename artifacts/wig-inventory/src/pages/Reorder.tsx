import { useState, useEffect, useCallback } from "react";
import {
  ShoppingCart, AlertTriangle, Package, Users, X, RefreshCw, Search, SlidersHorizontal, Check
} from "lucide-react";
import { useOrder } from "@/context/OrderContext";
import { Layout } from "@/components/Layout";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface StockGroup {
  name: string;
  size: string;
  color: string;
  total: number;
  available: number;
  assigned: number;
  sold: number;
  returned: number;
  avgPrice: number | null;
  isLow: boolean;
  threshold: number;
}

interface StockAssignment {
  assignmentId: string;
  assignedAt: string;
  barcode: string | null;
  seller: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  } | null;
}

function AddToOrderModal({ group, onClose }: { group: StockGroup; onClose: () => void }) {
  const { addItem, isInOrder } = useOrder();
  const alreadyIn = isInOrder(group.name, group.size, group.color);
  const defaultQty = String(Math.max(group.threshold - group.available + 5, 5));
  const [qty, setQty] = useState(alreadyIn ? defaultQty : defaultQty);

  function handleAdd() {
    addItem({ name: group.name, size: group.size, color: group.color, quantity: qty });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h3 className="font-display text-lg text-white/90">{group.name}</h3>
            <p className="text-sm text-white/50">{group.color} · Size {group.size}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-3 gap-3 bg-white/5 rounded-xl p-3 border border-white/5 text-center">
            <div>
              <p className="text-xl font-bold text-white/90">{group.total}</p>
              <p className="text-xs text-white/40 mt-0.5">Total</p>
            </div>
            <div>
              <p className="text-xl font-bold text-orange-400">{group.available}</p>
              <p className="text-xs text-white/40 mt-0.5">Available</p>
            </div>
            <div>
              <p className="text-xl font-bold text-violet-400">{group.assigned}</p>
              <p className="text-xs text-white/40 mt-0.5">Assigned</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">Quantity to Order</label>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2.5 text-white/80 text-sm focus:outline-none focus:border-primary text-center text-lg font-semibold"
              autoFocus
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex gap-3">
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-white/10 text-white/60 text-sm hover:bg-white/15 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleAdd}
            className="flex-1 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
          >
            <ShoppingCart className="w-4 h-4" />
            {alreadyIn ? "Update Order" : "Add to Order"}
          </button>
        </div>
      </div>
    </div>
  );
}

function StockBar({ available, total }: { available: number; total: number }) {
  const pct = total > 0 ? Math.round((available / total) * 100) : 0;
  const color = available === 0 ? "bg-red-500" : available <= 2 ? "bg-orange-400" : available <= 5 ? "bg-yellow-400" : "bg-emerald-400";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-white/50 tabular-nums w-8 text-right">{pct}%</span>
    </div>
  );
}

function AssignmentsPanel({ name, size, color, onClose }: { name: string; size: string; color: string; onClose: () => void }) {
  const [data, setData] = useState<StockAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ name, size, color });
    fetch(`${BASE}/api/stock/assignments?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setData(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [name, size, color]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h3 className="font-display text-xl text-white/90">{name}</h3>
            <p className="text-sm text-white/50">{color} · Size {size} — currently assigned to sellers</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-6">
          {loading && <p className="text-center text-white/40 py-8">Loading assignments…</p>}
          {error && <p className="text-center text-red-400 py-8">{error}</p>}
          {!loading && !error && data.length === 0 && (
            <p className="text-center text-white/40 py-8">No active assignments found for this wig type.</p>
          )}
          {!loading && !error && data.length > 0 && (
            <div className="space-y-3">
              {data.map((a) => (
                <div key={a.assignmentId} className="flex items-center justify-between bg-white/5 rounded-xl px-4 py-3 border border-white/5">
                  <div>
                    <p className="text-sm font-medium text-white/90">{a.seller?.name ?? "Unknown Seller"}</p>
                    <div className="flex gap-3 mt-0.5">
                      {a.seller?.phone && <span className="text-xs text-white/50">{a.seller.phone}</span>}
                      {a.seller?.email && <span className="text-xs text-white/50">{a.seller.email}</span>}
                      {a.barcode && <span className="text-xs text-white/30">#{a.barcode}</span>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-white/40">Assigned</p>
                    <p className="text-xs text-white/60">{new Date(a.assignedAt).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* eslint-disable @typescript-eslint/no-unused-vars */
function _DELETED_ReorderModal({ group, onClose }: { group: StockGroup; onClose: () => void }) {
  const [step, setStep] = useState<"form" | "preview">("form");
  const [form, setForm] = useState({
    quantity: String(Math.max(group.threshold - group.available + 5, 5)),
    unitCost: "",
    supplierName: "China Wig Supplier",
    supplierContact: "",
    shippingMethod: "air" as "air" | "sea",
    notes: "",
  });

  const parsedQty = parseInt(form.quantity) || 0;
  const totalCost = form.unitCost && !isNaN(parseFloat(form.unitCost)) && parsedQty > 0
    ? (parseFloat(form.unitCost) * parsedQty).toFixed(2)
    : null;

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const poNumber = `PO-${Date.now().toString().slice(-6)}`;

  function update(k: keyof ReorderForm, v: any) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  if (step === "preview") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
        <div
          className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 className="font-display text-xl text-white/90">Purchase Order</h3>
            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
              >
                <Printer className="w-4 h-4" /> Print / Save PDF
              </button>
              <button onClick={onClose} className="p-2 rounded-lg text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-8 space-y-6 print:bg-white print:text-black" id="purchase-order">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="font-display text-3xl text-primary">Purchase Order</h2>
                <p className="text-white/50 text-sm mt-1">It's All About Hair — natureal Paris</p>
              </div>
              <div className="text-right text-sm text-white/50">
                <p><span className="font-medium text-white/70">PO #:</span> {poNumber}</p>
                <p><span className="font-medium text-white/70">Date:</span> {today}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Supplier</p>
                <p className="text-white/90 font-medium">{form.supplierName || "—"}</p>
                {form.supplierContact && <p className="text-white/60 text-sm mt-1">{form.supplierContact}</p>}
              </div>
              <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Ship To</p>
                <p className="text-white/90 font-medium">It's All About Hair</p>
                <p className="text-white/60 text-sm mt-1">Warehouse</p>
              </div>
            </div>

            <div className="border border-white/10 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-white/5">
                  <tr>
                    <th className="px-4 py-3 text-left text-white/40 font-medium uppercase text-xs tracking-wider">Item</th>
                    <th className="px-4 py-3 text-center text-white/40 font-medium uppercase text-xs tracking-wider">Color</th>
                    <th className="px-4 py-3 text-center text-white/40 font-medium uppercase text-xs tracking-wider">Size</th>
                    <th className="px-4 py-3 text-center text-white/40 font-medium uppercase text-xs tracking-wider">Qty</th>
                    <th className="px-4 py-3 text-right text-white/40 font-medium uppercase text-xs tracking-wider">Unit Price</th>
                    <th className="px-4 py-3 text-right text-white/40 font-medium uppercase text-xs tracking-wider">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-white/5">
                    <td className="px-4 py-4 text-white/90 font-medium">{group.name}</td>
                    <td className="px-4 py-4 text-white/60 text-center">{group.color}</td>
                    <td className="px-4 py-4 text-white/60 text-center">{group.size}</td>
                    <td className="px-4 py-4 text-white/90 font-semibold text-center">{form.quantity}</td>
                    <td className="px-4 py-4 text-white/60 text-right">{form.unitCost ? `$${parseFloat(form.unitCost).toFixed(2)}` : "—"}</td>
                    <td className="px-4 py-4 text-white/90 font-semibold text-right">{totalCost ? `$${totalCost}` : "—"}</td>
                  </tr>
                </tbody>
                <tfoot className="border-t border-white/10 bg-white/5">
                  <tr>
                    <td colSpan={5} className="px-4 py-3 text-right text-white/60 font-medium">Grand Total</td>
                    <td className="px-4 py-3 text-right text-primary font-bold text-base">{totalCost ? `$${totalCost}` : "—"}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                <p className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-1">Shipping Method</p>
                <p className="text-white/90 capitalize">{form.shippingMethod === "air" ? "Air Freight" : "Sea Freight"}</p>
              </div>
              {form.notes && (
                <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                  <p className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-1">Notes</p>
                  <p className="text-white/90">{form.notes}</p>
                </div>
              )}
            </div>
          </div>

          <div className="px-6 py-4 border-t border-white/10 flex justify-between">
            <button onClick={() => setStep("form")} className="text-sm text-white/50 hover:text-white/80 transition-colors">
              ← Edit Order
            </button>
            <button onClick={onClose} className="px-4 py-2 rounded-xl bg-white/10 text-white/70 text-sm hover:bg-white/20 transition-colors">
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-2xl w-full max-w-lg mx-4 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h3 className="font-display text-xl text-white/90">Reorder Wigs</h3>
            <p className="text-sm text-white/50">{group.name} · {group.color} · Size {group.size}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-3 gap-3 bg-white/5 rounded-xl p-3 border border-white/5">
            <div className="text-center">
              <p className="text-2xl font-bold text-white/90">{group.total}</p>
              <p className="text-xs text-white/40 mt-0.5">Total</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-orange-400">{group.available}</p>
              <p className="text-xs text-white/40 mt-0.5">Available</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-violet-400">{group.assigned}</p>
              <p className="text-xs text-white/40 mt-0.5">Assigned</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-white/50 mb-1.5">Quantity to Order</label>
              <input
                type="number"
                min={1}
                value={form.quantity}
                onChange={(e) => update("quantity", e.target.value)}
                className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/50 mb-1.5">Unit Cost (USD)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                placeholder="e.g. 45.00"
                value={form.unitCost}
                onChange={(e) => update("unitCost", e.target.value)}
                className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">Supplier Name</label>
            <input
              type="text"
              value={form.supplierName}
              onChange={(e) => update("supplierName", e.target.value)}
              className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">Supplier Contact (WeChat / Email / Phone)</label>
            <input
              type="text"
              placeholder="e.g. wechat: supplier123"
              value={form.supplierContact}
              onChange={(e) => update("supplierContact", e.target.value)}
              className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">Shipping Method</label>
            <div className="flex gap-3">
              {(["air", "sea"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => update("shippingMethod", m)}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium border transition-colors ${
                    form.shippingMethod === m
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-white/5 text-white/60 border-white/10 hover:bg-white/10"
                  }`}
                >
                  {m === "air" ? "✈ Air Freight" : "🚢 Sea Freight"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">Notes</label>
            <textarea
              rows={2}
              placeholder="Specific requirements, color match notes, urgency…"
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm focus:outline-none focus:border-primary resize-none"
            />
          </div>

          {totalCost && (
            <div className="flex items-center justify-between bg-primary/10 border border-primary/20 rounded-xl px-4 py-3">
              <span className="text-sm text-white/60">Estimated Total</span>
              <span className="text-lg font-bold text-primary">${totalCost}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex gap-3">
          <button onClick={onClose} className="flex-1 py-2 rounded-xl bg-white/10 text-white/60 text-sm font-medium hover:bg-white/15 transition-colors">
            Cancel
          </button>
          <button
            onClick={() => setStep("preview")}
            className="flex-1 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" /> Generate Order
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Reorder() {
  const [groups, setGroups] = useState<StockGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(3);
  const [activeFilter, setActiveFilter] = useState<"all" | "low" | "out" | "healthy">("all");
  const [search, setSearch] = useState("");
  const [assignmentPanel, setAssignmentPanel] = useState<StockGroup | null>(null);
  const [addTarget, setAddTarget] = useState<StockGroup | null>(null);
  const { isInOrder } = useOrder();

  const fetchData = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`${BASE}/api/stock?threshold=${threshold}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setGroups(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [threshold]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const lowCount = groups.filter((g) => g.isLow).length;
  const outOfStock = groups.filter((g) => g.available === 0).length;
  const healthyCount = groups.filter((g) => !g.isLow).length;

  const filtered = groups.filter((g) => {
    if (activeFilter === "out" && g.available !== 0) return false;
    if (activeFilter === "low" && (g.available === 0 || !g.isLow)) return false;
    if (activeFilter === "healthy" && g.isLow) return false;
    if (search) {
      const q = search.toLowerCase();
      return g.name.toLowerCase().includes(q) || g.color.toLowerCase().includes(q) || g.size.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <Layout>
    <div className="space-y-6">
      {assignmentPanel && (
        <AssignmentsPanel
          name={assignmentPanel.name}
          size={assignmentPanel.size}
          color={assignmentPanel.color}
          onClose={() => setAssignmentPanel(null)}
        />
      )}
      {addTarget && (
        <AddToOrderModal group={addTarget} onClose={() => setAddTarget(null)} />
      )}

      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">Reorder Center</h1>
          <p className="text-white/50 mt-1">Track stock levels and reorder low inventory from your supplier.</p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 text-white/60 text-sm border border-white/10 hover:bg-white/10 transition-colors"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { key: "all" as const, label: "Total SKUs", value: groups.length, valueColor: "text-white/90", activeRing: "ring-white/20", activeBg: "bg-white/10" },
          { key: "low" as const, label: "Low Stock", value: lowCount, valueColor: "text-orange-400", activeRing: "ring-orange-500/40", activeBg: "bg-orange-500/10" },
          { key: "out" as const, label: "Out of Stock", value: outOfStock, valueColor: "text-red-400", activeRing: "ring-red-500/40", activeBg: "bg-red-500/10" },
          { key: "healthy" as const, label: "Healthy", value: healthyCount, valueColor: "text-emerald-400", activeRing: "ring-emerald-500/40", activeBg: "bg-emerald-500/10" },
        ].map(({ key, label, value, valueColor, activeRing, activeBg }) => {
          const isActive = activeFilter === key;
          return (
            <button
              key={key}
              onClick={() => setActiveFilter(isActive ? "all" : key)}
              className={`text-left rounded-2xl p-4 border transition-all duration-200 ring-2 ${
                isActive
                  ? `${activeBg} border-white/20 ${activeRing}`
                  : "bg-[hsl(260,18%,12%)] border-white/10 ring-transparent hover:border-white/20 hover:bg-white/5"
              }`}
            >
              <p className="text-xs text-white/40 font-medium uppercase tracking-wider">{label}</p>
              <p className={`text-3xl font-bold mt-1 ${valueColor}`}>{value}</p>
              {isActive && key !== "all" && <p className="text-[10px] text-white/30 mt-1">Click to clear filter</p>}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <input
            type="text"
            placeholder="Search wig name, color, size…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[hsl(260,18%,12%)] border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-white/80 text-sm placeholder:text-white/30 focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-white/40" />
          <span className="text-sm text-white/50">Low stock threshold:</span>
          <input
            type="number"
            min={1}
            max={20}
            value={threshold}
            onChange={(e) => setThreshold(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-16 bg-[hsl(260,18%,12%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm text-center focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {loading && (
        <div className="text-center py-16 text-white/40">Loading stock levels…</div>
      )}
      {error && (
        <div className="text-center py-16 text-red-400">{error}</div>
      )}

      {!loading && !error && (
        <div className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Wig / Style</th>
                <th className="px-4 py-3.5 text-center text-xs font-semibold text-white/40 uppercase tracking-wider">Size</th>
                <th className="px-4 py-3.5 text-center text-xs font-semibold text-white/40 uppercase tracking-wider">Color</th>
                <th className="px-4 py-3.5 text-center text-xs font-semibold text-white/40 uppercase tracking-wider">Available</th>
                <th className="px-4 py-3.5 text-center text-xs font-semibold text-white/40 uppercase tracking-wider">Assigned</th>
                <th className="px-4 py-3.5 text-center text-xs font-semibold text-white/40 uppercase tracking-wider">Total</th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-white/40 uppercase tracking-wider w-40">Stock Level</th>
                <th className="px-6 py-3.5 text-right text-xs font-semibold text-white/40 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-white/30">
                    {activeFilter !== "all" ? `No ${activeFilter === "out" ? "out-of-stock" : activeFilter} items found.` : "No wigs found."}
                  </td>
                </tr>
              )}
              {filtered.map((g, i) => {
                const statusColor =
                  g.available === 0
                    ? "bg-red-500/20 text-red-300 border-red-500/30"
                    : g.isLow
                    ? "bg-orange-500/20 text-orange-300 border-orange-500/30"
                    : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
                const statusLabel =
                  g.available === 0 ? "Out of Stock" : g.isLow ? "Low Stock" : "In Stock";
                return (
                  <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusColor}`}>
                          {statusLabel}
                        </span>
                        <span className="font-medium text-white/90">{g.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center text-white/60">{g.size}</td>
                    <td className="px-4 py-4 text-center text-white/60">{g.color}</td>
                    <td className="px-4 py-4 text-center">
                      <span className={`font-bold text-lg ${g.available === 0 ? "text-red-400" : g.isLow ? "text-orange-400" : "text-emerald-400"}`}>
                        {g.available}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center text-violet-400 font-medium">{g.assigned}</td>
                    <td className="px-4 py-4 text-center text-white/50">{g.total}</td>
                    <td className="px-6 py-4">
                      <StockBar available={g.available} total={g.total} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 justify-end">
                        {g.assigned > 0 && (
                          <button
                            onClick={() => setAssignmentPanel(g)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/10 text-violet-300 border border-violet-500/20 text-xs font-medium hover:bg-violet-500/20 transition-colors"
                          >
                            <Users className="w-3.5 h-3.5" />
                            See Who Has It
                          </button>
                        )}
                        <button
                          onClick={() => setAddTarget(g)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            isInOrder(g.name, g.size, g.color)
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/25"
                              : "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                          }`}
                        >
                          {isInOrder(g.name, g.size, g.color)
                            ? <><Check className="w-3.5 h-3.5" /> In Order</>
                            : <><ShoppingCart className="w-3.5 h-3.5" /> Add to Order</>
                          }
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length > 0 && (
            <div className="px-6 py-3 border-t border-white/5 text-xs text-white/30">
              Showing {filtered.length} of {groups.length} SKUs
            </div>
          )}
        </div>
      )}
    </div>
    </Layout>
  );
}
