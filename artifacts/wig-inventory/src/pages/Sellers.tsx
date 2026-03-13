import React, { useState } from "react";
import { Plus, Trash2, Loader2, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetSellers, 
  useCreateSeller, 
  useDeleteSeller, 
  getGetSellersQueryKey,
  getGetDashboardStatsQueryKey
} from "@workspace/api-client-react";
import { formatDate } from "@/lib/utils";
import { Layout } from "@/components/Layout";
import { Modal } from "@/components/Modal";
import { useToast } from "@/hooks/use-toast";

export default function Sellers() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: sellers, isLoading } = useGetSellers();
  const { mutate: createSeller, isPending: isCreating } = useCreateSeller();
  const { mutate: deleteSeller } = useDeleteSeller();
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    contactInfo: "",
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createSeller(
      { data: formData },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSellersQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
          setIsAddModalOpen(false);
          setFormData({ name: "", contactInfo: "" });
          toast({ title: "Seller added successfully" });
        },
        onError: (err: any) => {
          toast({ title: "Failed to add seller", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this seller?")) {
      deleteSeller(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getGetSellersQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
            toast({ title: "Seller deleted" });
          }
        }
      );
    }
  };

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Sellers Directory</h1>
          <p className="text-slate-500 mt-1">Manage your wholesale distributors and retail partners.</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          Add Seller
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4">Seller Info</th>
                <th className="px-6 py-4">Contact Details</th>
                <th className="px-6 py-4">Joined Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-slate-400 mx-auto" />
                  </td>
                </tr>
              ) : sellers?.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-16 text-center text-slate-500">
                    <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-lg font-medium text-slate-700">No sellers found</p>
                    <p>Add your first seller partner.</p>
                  </td>
                </tr>
              ) : (
                sellers?.map((seller) => (
                  <tr key={seller.id} className="table-row-hover">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 font-bold font-display">
                          {seller.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="font-semibold text-slate-900">{seller.name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{seller.contactInfo}</td>
                    <td className="px-6 py-4 text-slate-500">{formatDate(seller.createdAt)}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleDelete(seller.id)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors inline-flex"
                        title="Delete seller"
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
        title="Add New Seller"
        description="Add a new partner to your distribution network."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">Seller Name</label>
            <input
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
              placeholder="e.g. Beauty Supply Co."
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">Contact Info</label>
            <input
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
              placeholder="Email or phone number"
              value={formData.contactInfo}
              onChange={e => setFormData({ ...formData, contactInfo: e.target.value })}
            />
          </div>
          <div className="pt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-5 py-2.5 rounded-xl text-slate-600 font-medium hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2.5 rounded-xl bg-primary text-white font-medium shadow-md hover:shadow-lg hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Seller
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
