import { useState } from "react";
import { ShoppingCart, Trash2, Printer, X, PackageOpen, ChevronRight } from "lucide-react";
import { useOrder } from "@/context/OrderContext";
import { Layout } from "@/components/Layout";

interface OrderForm {
  supplierName: string;
  supplierContact: string;
  shippingMethod: "air" | "sea";
  notes: string;
  unitCosts: Record<string, string>;
}

function PurchaseOrderPreview({
  form,
  items,
  onBack,
  onClose,
}: {
  form: OrderForm;
  items: { id: string; name: string; size: string; color: string; quantity: string }[];
  onBack: () => void;
  onClose: () => void;
}) {
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const poNumber = `PO-${Date.now().toString().slice(-6)}`;

  const lineItems = items.map((item) => {
    const qty = parseInt(item.quantity) || 0;
    const cost = parseFloat(form.unitCosts[item.id] || "0") || 0;
    return { ...item, qty, unitCost: cost, total: qty * cost };
  });

  const grandTotal = lineItems.reduce((s, l) => s + l.total, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-2xl w-full max-w-3xl mx-4 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h3 className="font-display text-xl text-white/90">Purchase Order Preview</h3>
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

        <div className="flex-1 overflow-auto p-8 space-y-6">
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
              <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Shipping</p>
              <p className="text-white/90 font-medium">{form.shippingMethod === "air" ? "✈ Air Freight" : "🚢 Sea Freight"}</p>
              <p className="text-white/50 text-sm mt-1">Ship to warehouse</p>
            </div>
          </div>

          <div className="border border-white/10 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-white/5">
                <tr>
                  <th className="px-4 py-3 text-left text-white/40 font-medium uppercase text-xs tracking-wider">Style</th>
                  <th className="px-4 py-3 text-center text-white/40 font-medium uppercase text-xs tracking-wider">Color</th>
                  <th className="px-4 py-3 text-center text-white/40 font-medium uppercase text-xs tracking-wider">Size</th>
                  <th className="px-4 py-3 text-center text-white/40 font-medium uppercase text-xs tracking-wider">Qty</th>
                  <th className="px-4 py-3 text-right text-white/40 font-medium uppercase text-xs tracking-wider">Unit Cost</th>
                  <th className="px-4 py-3 text-right text-white/40 font-medium uppercase text-xs tracking-wider">Total</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((line) => (
                  <tr key={line.id} className="border-t border-white/5">
                    <td className="px-4 py-3 text-white/90 font-medium">{line.name}</td>
                    <td className="px-4 py-3 text-white/60 text-center">{line.color}</td>
                    <td className="px-4 py-3 text-white/60 text-center">{line.size}</td>
                    <td className="px-4 py-3 text-white/90 font-semibold text-center">{line.qty}</td>
                    <td className="px-4 py-3 text-white/60 text-right">{line.unitCost > 0 ? `$${line.unitCost.toFixed(2)}` : "—"}</td>
                    <td className="px-4 py-3 text-white/90 font-semibold text-right">{line.total > 0 ? `$${line.total.toFixed(2)}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-white/10 bg-white/5">
                <tr>
                  <td colSpan={5} className="px-4 py-3 text-right text-white/60 font-medium">Grand Total</td>
                  <td className="px-4 py-3 text-right text-primary font-bold text-base">{grandTotal > 0 ? `$${grandTotal.toFixed(2)}` : "—"}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {form.notes && (
            <div className="bg-white/5 rounded-xl p-4 border border-white/5">
              <p className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-1">Notes</p>
              <p className="text-white/80 text-sm">{form.notes}</p>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex justify-between">
          <button onClick={onBack} className="text-sm text-white/50 hover:text-white/80 transition-colors">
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

export default function Order() {
  const { items, updateQty, removeItem, clearOrder } = useOrder();
  const [showForm, setShowForm] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [form, setForm] = useState<OrderForm>({
    supplierName: "China Wig Supplier",
    supplierContact: "",
    shippingMethod: "air",
    notes: "",
    unitCosts: {},
  });

  function updateForm(k: keyof Omit<OrderForm, "unitCosts">, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function updateUnitCost(id: string, val: string) {
    setForm((f) => ({ ...f, unitCosts: { ...f.unitCosts, [id]: val } }));
  }

  const totalItems = items.reduce((s, i) => s + (parseInt(i.quantity) || 0), 0);

  if (items.length === 0) {
    return (
      <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">My Order</h1>
          <p className="text-white/50 mt-1">Items you've queued to reorder from your supplier.</p>
        </div>
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
            <PackageOpen className="w-8 h-8 text-white/20" />
          </div>
          <p className="text-white/40 text-lg">Your order is empty</p>
          <p className="text-white/25 text-sm">Go to the Reorder Center and click "Add to Order" on any wig you need</p>
        </div>
      </div>
      </Layout>
    );
  }

  return (
    <Layout>
    <div className="space-y-6">
      {showPreview && (
        <PurchaseOrderPreview
          form={form}
          items={items}
          onBack={() => { setShowPreview(false); setShowForm(true); }}
          onClose={() => { setShowPreview(false); setShowForm(false); }}
        />
      )}

      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">My Order</h1>
          <p className="text-white/50 mt-1">{items.length} wig type{items.length !== 1 ? "s" : ""} · {totalItems} units total</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={clearOrder}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 text-white/50 text-sm border border-white/10 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20 transition-colors"
          >
            <Trash2 className="w-4 h-4" /> Clear All
          </button>
          <button
            onClick={() => { setShowForm(true); setShowPreview(false); }}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
          >
            Place Order <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-6 py-3.5 border-b border-white/10 bg-white/5">
          <p className="text-xs font-semibold text-white/40 uppercase tracking-wider">Order Items</p>
        </div>
        <div className="divide-y divide-white/5">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-4 px-6 py-4">
              <div className="flex-1">
                <p className="font-medium text-white/90">{item.name}</p>
                <p className="text-sm text-white/50 mt-0.5">{item.color} · Size {item.size}</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-white/40">Qty</label>
                <input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => updateQty(item.id, e.target.value)}
                  className="w-20 bg-[hsl(260,18%,16%)] border border-white/10 rounded-lg px-3 py-1.5 text-white/80 text-sm text-center focus:outline-none focus:border-primary"
                />
              </div>
              <button
                onClick={() => removeItem(item.id)}
                className="p-2 text-white/30 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-xl text-white/90">Order Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-white/50 mb-1.5">Supplier Name</label>
              <input
                type="text"
                value={form.supplierName}
                onChange={(e) => updateForm("supplierName", e.target.value)}
                className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/50 mb-1.5">Supplier Contact (WeChat / Email / Phone)</label>
              <input
                type="text"
                placeholder="e.g. wechat: supplier123"
                value={form.supplierContact}
                onChange={(e) => updateForm("supplierContact", e.target.value)}
                className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">Shipping Method</label>
            <div className="flex gap-3">
              {(["air", "sea"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => updateForm("shippingMethod", m)}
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
            <label className="block text-xs font-medium text-white/50 mb-2">Unit Cost per Style (optional)</label>
            <div className="space-y-2">
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-3">
                  <span className="flex-1 text-sm text-white/70">{item.name} · {item.color} · Size {item.size}</span>
                  <div className="relative w-32">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30 text-sm">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="0.00"
                      value={form.unitCosts[item.id] ?? ""}
                      onChange={(e) => updateUnitCost(item.id, e.target.value)}
                      className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl pl-7 pr-3 py-1.5 text-white/80 text-sm focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5">Notes</label>
            <textarea
              rows={3}
              placeholder="Specific requirements, color match notes, urgency…"
              value={form.notes}
              onChange={(e) => updateForm("notes", e.target.value)}
              className="w-full bg-[hsl(260,18%,16%)] border border-white/10 rounded-xl px-3 py-2 text-white/80 text-sm focus:outline-none focus:border-primary resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl bg-white/10 text-white/60 text-sm hover:bg-white/15 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => { setShowForm(false); setShowPreview(true); }}
              className="flex-1 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" /> Generate Purchase Order
            </button>
          </div>
        </div>
      )}
    </div>
    </Layout>
  );
}
