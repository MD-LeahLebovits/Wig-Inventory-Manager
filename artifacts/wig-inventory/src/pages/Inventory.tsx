import React, { useState } from "react";
import { Plus, Trash2, Loader2, PackageX } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetWigs, 
  useCreateWig, 
  useDeleteWig, 
  getGetWigsQueryKey,
  getGetDashboardStatsQueryKey
} from "@workspace/api-client-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Layout } from "@/components/Layout";
import { StatusBadge } from "@/components/StatusBadge";
import { Modal } from "@/components/Modal";
import { useToast } from "@/hooks/use-toast";

export default function Inventory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: wigs, isLoading } = useGetWigs();
  const { mutate: createWig, isPending: isCreating } = useCreateWig();
  const { mutate: deleteWig } = useDeleteWig();
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    style: "",
    color: "",
    size: "",
    costPrice: "",
    sellingPrice: "",
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createWig(
      {
        data: {
          style: formData.style,
          color: formData.color,
          size: formData.size,
          costPrice: parseFloat(formData.costPrice),
          sellingPrice: parseFloat(formData.sellingPrice),
        }
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetWigsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
          setIsAddModalOpen(false);
          setFormData({ style: "", color: "", size: "", costPrice: "", sellingPrice: "" });
          toast({ title: "Wig added successfully" });
        },
        onError: (err: any) => {
          toast({ title: "Failed to add wig", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this wig?")) {
      deleteWig(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getGetWigsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
            toast({ title: "Wig deleted" });
          }
        }
      );
    }
  };

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-display font-bold text-white/90">Inventory</h1>
          <p className="text-white/50 mt-1">Manage all your wig stock, pricing, and details.</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          Add Wig
        </button>
      </div>

      <div className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-xl shadow-black/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 border-b border-white/10 text-white/50 font-semibold uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4">Style & Details</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Cost Price</th>
                <th className="px-6 py-4">Selling Price</th>
                <th className="px-6 py-4">Added</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-white/40 mx-auto" />
                  </td>
                </tr>
              ) : wigs?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-white/50">
                    <PackageX className="w-12 h-12 text-white/30 mx-auto mb-3" />
                    <p className="text-lg font-medium text-white/70">No wigs found</p>
                    <p>Add your first wig to get started.</p>
                  </td>
                </tr>
              ) : (
                wigs?.map((wig) => (
                  <tr key={wig.id} className="table-row-hover">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-white/90">{wig.style}</div>
                      <div className="text-white/50 mt-0.5">
                        {wig.color} • {wig.size}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={wig.status} />
                    </td>
                    <td className="px-6 py-4 font-medium text-white/70">{formatCurrency(wig.costPrice)}</td>
                    <td className="px-6 py-4 font-medium text-emerald-400">{formatCurrency(wig.sellingPrice)}</td>
                    <td className="px-6 py-4 text-white/50">{formatDate(wig.createdAt)}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleDelete(wig.id)}
                        className="p-2 text-white/40 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors inline-flex"
                        title="Delete wig"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add New Wig"
        description="Enter the details for the new inventory item."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/70">Style / Name</label>
            <input
              required
              className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 focus:bg-[hsl(260,18%,18%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
              placeholder="e.g. Body Wave Lace Front"
              value={formData.style}
              onChange={e => setFormData({ ...formData, style: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white/70">Color</label>
              <input
                required
                className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 focus:bg-[hsl(260,18%,18%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                placeholder="e.g. 1B, 613"
                value={formData.color}
                onChange={e => setFormData({ ...formData, color: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white/70">Size/Length</label>
              <input
                required
                className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 focus:bg-[hsl(260,18%,18%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                placeholder="e.g. 24 inch"
                value={formData.size}
                onChange={e => setFormData({ ...formData, size: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white/70">Cost Price ($)</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 focus:bg-[hsl(260,18%,18%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                placeholder="0.00"
                value={formData.costPrice}
                onChange={e => setFormData({ ...formData, costPrice: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white/70">Selling Price ($)</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 focus:bg-[hsl(260,18%,18%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                placeholder="0.00"
                value={formData.sellingPrice}
                onChange={e => setFormData({ ...formData, sellingPrice: e.target.value })}
              />
            </div>
          </div>
          <div className="pt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-5 py-2.5 rounded-xl text-white/60 font-medium hover:bg-white/5 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-medium shadow-md hover:shadow-lg hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Item
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
