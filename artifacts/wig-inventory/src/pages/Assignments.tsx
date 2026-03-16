import React, { useState } from "react";
import { Tag, Plus, CheckCircle, RotateCcw, Trash2, Loader2, Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetAssignments, 
  useCreateAssignment, 
  useUpdateAssignmentStatus, 
  useDeleteAssignment,
  useGetWigs,
  useGetSellers,
  getGetAssignmentsQueryKey,
  getGetWigsQueryKey,
  getGetDashboardStatsQueryKey
} from "@workspace/api-client-react";
import { formatDate } from "@/lib/utils";
import { Layout } from "@/components/Layout";
import { StatusBadge } from "@/components/StatusBadge";
import { Modal } from "@/components/Modal";
import { useToast } from "@/hooks/use-toast";

export default function Assignments() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: assignments, isLoading: loadingAssignments } = useGetAssignments();
  const { data: wigs, isLoading: loadingWigs } = useGetWigs();
  const { data: sellers, isLoading: loadingSellers } = useGetSellers();
  
  const { mutate: createAssignment, isPending: isCreating } = useCreateAssignment();
  const { mutate: updateStatus } = useUpdateAssignmentStatus();
  const { mutate: deleteAssignment } = useDeleteAssignment();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState({
    wigId: "",
    sellerId: "",
  });

  const availableWigs = wigs?.filter(w => w.status === 'available') || [];

  const filteredAssignments = assignments?.filter((a) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.wig?.style?.toLowerCase().includes(q) ||
      a.wig?.size?.toLowerCase().includes(q) ||
      a.wig?.color?.toLowerCase().includes(q) ||
      a.seller?.name?.toLowerCase().includes(q)
    );
  }) ?? [];

  const refreshQueries = () => {
    queryClient.invalidateQueries({ queryKey: getGetAssignmentsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetWigsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.wigId || !formData.sellerId) {
      toast({ title: "Please select both wig and seller", variant: "destructive" });
      return;
    }
    
    createAssignment(
      { data: { wigId: formData.wigId, sellerId: formData.sellerId } },
      {
        onSuccess: () => {
          refreshQueries();
          setIsAddModalOpen(false);
          setFormData({ wigId: "", sellerId: "" });
          toast({ title: "Wig assigned successfully" });
        },
        onError: (err: any) => {
          toast({ title: "Failed to assign wig", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  const handleUpdateStatus = (id: string, status: 'sold' | 'returned') => {
    updateStatus(
      { id, data: { status } },
      {
        onSuccess: () => {
          refreshQueries();
          toast({ title: `Assignment marked as ${status}` });
        },
        onError: (err: any) => {
          toast({ title: "Update failed", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this assignment?")) {
      deleteAssignment(
        { id },
        {
          onSuccess: () => {
            refreshQueries();
            toast({ title: "Assignment deleted" });
          }
        }
      );
    }
  };

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Assignments</h1>
          <p className="text-slate-500 mt-1">Track where your inventory is currently located.</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          New Assignment
        </button>
      </div>

      <div className="relative mb-5">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search by wig name, size, color, or seller…"
          className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 bg-white shadow-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-medium"
          >
            Clear
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4">Wig / Item</th>
                <th className="px-6 py-4">Seller</th>
                <th className="px-6 py-4">Assigned Date</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingAssignments ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-slate-400 mx-auto" />
                  </td>
                </tr>
              ) : filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-slate-500">
                    <Tag className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    {searchQuery ? (
                      <>
                        <p className="text-lg font-medium text-slate-700">No results found</p>
                        <p>Try a different name, size, color, or seller.</p>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-medium text-slate-700">No assignments yet</p>
                        <p>Assign inventory to a seller to track it here.</p>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                filteredAssignments.map((assignment) => (
                  <tr key={assignment.id} className="table-row-hover">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{assignment.wig?.style || `Wig #${assignment.wigId}`}</div>
                      <div className="text-slate-500 mt-0.5 text-xs">
                        {assignment.wig?.color} • {assignment.wig?.size}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-700">
                      {assignment.seller?.name || `Seller #${assignment.sellerId}`}
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      {formatDate(assignment.assignedAt)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={assignment.status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {assignment.status === 'assigned' && (
                          <>
                            <button
                              onClick={() => handleUpdateStatus(assignment.id, 'sold')}
                              className="px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Mark Sold
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(assignment.id, 'returned')}
                              className="px-3 py-1.5 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Return
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => handleDelete(assignment.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors ml-2"
                          title="Delete assignment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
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
        title="New Assignment"
        description="Dispatch inventory to a seller."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">Select Item</label>
            <select
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
              value={formData.wigId}
              onChange={e => setFormData({ ...formData, wigId: e.target.value })}
            >
              <option value="" disabled>Select an available wig...</option>
              {loadingWigs ? (
                <option disabled>Loading...</option>
              ) : availableWigs.length === 0 ? (
                <option disabled>No available wigs</option>
              ) : (
                availableWigs.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.style} - {w.color} ({w.size})
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">Select Seller</label>
            <select
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
              value={formData.sellerId}
              onChange={e => setFormData({ ...formData, sellerId: e.target.value })}
            >
              <option value="" disabled>Select a seller...</option>
              {loadingSellers ? (
                <option disabled>Loading...</option>
              ) : sellers?.length === 0 ? (
                <option disabled>No sellers found</option>
              ) : (
                sellers?.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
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
              disabled={isCreating || !formData.wigId || !formData.sellerId}
              className="px-5 py-2.5 rounded-xl bg-primary text-white font-medium shadow-md hover:shadow-lg hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Assignment
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
