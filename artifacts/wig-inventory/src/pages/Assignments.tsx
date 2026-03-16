import React, { useState, useMemo } from "react";
import { Tag, Plus, CheckCircle, RotateCcw, Trash2, Loader2, Search, SlidersHorizontal, X, Printer } from "lucide-react";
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
  getGetDashboardStatsQueryKey,
  type Assignment,
} from "@workspace/api-client-react";
import { formatDate } from "@/lib/utils";
import { Layout } from "@/components/Layout";
import { StatusBadge } from "@/components/StatusBadge";
import { Modal } from "@/components/Modal";
import { useToast } from "@/hooks/use-toast";
import { ShippingLabelModal } from "@/components/ShippingLabelModal";

const EMPTY_FILTERS = { status: "", color: "", size: "", seller: "", wigType: "" };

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
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [formData, setFormData] = useState({ wigId: "", sellerId: "" });
  const [labelTarget, setLabelTarget] = useState<Assignment | null>(null);

  const availableWigs = wigs?.filter(w => w.status === 'available') || [];

  const filterOptions = useMemo(() => {
    const all = assignments ?? [];
    const unique = (arr: (string | undefined | null)[]) =>
      [...new Set(arr.filter(Boolean))].sort() as string[];
    return {
      statuses: unique(all.map(a => a.status)),
      colors: unique(all.map(a => a.wig?.color)),
      sizes: unique(all.map(a => a.wig?.size)),
      sellers: unique(all.map(a => a.seller?.name)),
      wigTypes: unique(all.map(a => a.wig?.style)),
    };
  }, [assignments]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const filteredAssignments = useMemo(() => {
    return (assignments ?? []).filter((a) => {
      const q = searchQuery.toLowerCase().trim();
      if (q && !(
        a.wig?.style?.toLowerCase().includes(q) ||
        a.wig?.size?.toLowerCase().includes(q) ||
        a.wig?.color?.toLowerCase().includes(q) ||
        a.seller?.name?.toLowerCase().includes(q)
      )) return false;
      if (filters.status && a.status !== filters.status) return false;
      if (filters.color && a.wig?.color !== filters.color) return false;
      if (filters.size && a.wig?.size !== filters.size) return false;
      if (filters.seller && a.seller?.name !== filters.seller) return false;
      if (filters.wigType && a.wig?.style !== filters.wigType) return false;
      return true;
    });
  }, [assignments, searchQuery, filters]);

  const hasAnyFilter = searchQuery.trim() || activeFilterCount > 0;

  const clearAll = () => {
    setSearchQuery("");
    setFilters(EMPTY_FILTERS);
  };

  const setFilter = (key: keyof typeof EMPTY_FILTERS, value: string) =>
    setFilters(f => ({ ...f, [key]: value }));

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
        onSuccess: () => { refreshQueries(); toast({ title: `Assignment marked as ${status}` }); },
        onError: (err: any) => { toast({ title: "Update failed", description: err.message, variant: "destructive" }); }
      }
    );
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this assignment?")) {
      deleteAssignment(
        { id },
        { onSuccess: () => { refreshQueries(); toast({ title: "Assignment deleted" }); } }
      );
    }
  };

  const selectClass = "w-full px-3 py-2 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all appearance-none cursor-pointer";

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-white/90">Assignments</h1>
          <p className="text-white/50 mt-1">Track where your inventory is currently located.</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          New Assignment
        </button>
      </div>

      {/* Search + Filter bar */}
      <div className="flex gap-3 mb-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by wig name, size, color, or seller…"
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 shadow-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all"
          />
        </div>
        <button
          onClick={() => setShowFilters(f => !f)}
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-all shadow-sm ${
            showFilters || activeFilterCount > 0
              ? "bg-primary text-primary-foreground border-primary shadow-primary/20"
              : "bg-[hsl(260,18%,12%)] border-white/10 text-white/60 hover:border-primary hover:text-primary"
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="ml-1 bg-[hsl(260,18%,12%)] text-primary text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </button>
        {hasAnyFilter && (
          <button
            onClick={clearAll}
            className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-white/10 bg-[hsl(260,18%,12%)] text-sm font-medium text-white/50 hover:text-red-400 hover:border-red-900/50 transition-all shadow-sm"
          >
            <X className="w-4 h-4" />
            Clear
          </button>
        )}
      </div>

      {/* Filter dropdowns */}
      {showFilters && (
        <div className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-sm p-4 mb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div>
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider block mb-1.5">Status</label>
            <select value={filters.status} onChange={e => setFilter("status", e.target.value)} className={selectClass}>
              <option value="">All</option>
              {filterOptions.statuses.map(s => (
                <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider block mb-1.5">Wig Type</label>
            <select value={filters.wigType} onChange={e => setFilter("wigType", e.target.value)} className={selectClass}>
              <option value="">All</option>
              {filterOptions.wigTypes.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider block mb-1.5">Color</label>
            <select value={filters.color} onChange={e => setFilter("color", e.target.value)} className={selectClass}>
              <option value="">All</option>
              {filterOptions.colors.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider block mb-1.5">Size</label>
            <select value={filters.size} onChange={e => setFilter("size", e.target.value)} className={selectClass}>
              <option value="">All</option>
              {filterOptions.sizes.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider block mb-1.5">Seller</label>
            <select value={filters.seller} onChange={e => setFilter("seller", e.target.value)} className={selectClass}>
              <option value="">All</option>
              {filterOptions.sellers.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Active filter chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {Object.entries(filters).map(([key, val]) =>
            val ? (
              <span key={key} className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/20 text-primary rounded-full text-xs font-semibold">
                {key === "wigType" ? "Type" : key.charAt(0).toUpperCase() + key.slice(1)}: {val}
                <button onClick={() => setFilter(key as keyof typeof EMPTY_FILTERS, "")} className="hover:text-primary/60">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ) : null
          )}
        </div>
      )}

      {/* Results count */}
      {!loadingAssignments && (
        <p className="text-xs text-white/40 mb-3">
          Showing <span className="font-semibold text-white/60">{filteredAssignments.length}</span> of{" "}
          <span className="font-semibold text-white/60">{assignments?.length ?? 0}</span> assignments
        </p>
      )}

      <div className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-xl shadow-black/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 border-b border-white/10 text-white/50 font-semibold uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4">Wig / Item</th>
                <th className="px-6 py-4">Seller</th>
                <th className="px-6 py-4">Assigned Date</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loadingAssignments ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-white/40 mx-auto" />
                  </td>
                </tr>
              ) : filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-white/50">
                    <Tag className="w-12 h-12 text-white/30 mx-auto mb-3" />
                    {hasAnyFilter ? (
                      <>
                        <p className="text-lg font-medium text-white/70">No results found</p>
                        <p className="mb-3">Try adjusting your search or filters.</p>
                        <button onClick={clearAll} className="text-primary text-sm font-medium hover:underline">Clear all filters</button>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-medium text-white/70">No assignments yet</p>
                        <p>Assign inventory to a seller to track it here.</p>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                filteredAssignments.map((assignment) => (
                  <tr key={assignment.id} className="table-row-hover">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-white/90">{assignment.wig?.style || `Wig #${assignment.wigId}`}</div>
                      <div className="text-white/50 mt-0.5 text-xs">
                        {assignment.wig?.color} • {assignment.wig?.size}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium text-white/70">
                      {assignment.seller?.name || `Seller #${assignment.sellerId}`}
                    </td>
                    <td className="px-6 py-4 text-white/50">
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
                              className="px-3 py-1.5 bg-emerald-900/40 text-emerald-300 border border-emerald-800/50 hover:bg-emerald-900/60 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Mark Sold
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(assignment.id, 'returned')}
                              className="px-3 py-1.5 bg-amber-900/40 text-amber-300 border border-amber-800/50 hover:bg-amber-900/60 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Return
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setLabelTarget(assignment)}
                          className="px-3 py-1.5 bg-amber-900/30 text-amber-300 border border-amber-800/40 hover:bg-amber-900/50 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                          title="Print shipping label"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Ship
                        </button>
                        <button
                          onClick={() => handleDelete(assignment.id)}
                          className="p-1.5 text-white/40 hover:text-red-400 hover:bg-white/5 rounded-md transition-colors ml-1"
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
            <label className="text-sm font-medium text-white/70">Select Item</label>
            <select
              required
              className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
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
            <label className="text-sm font-medium text-white/70">Select Seller</label>
            <select
              required
              className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(260,18%,16%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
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
              className="px-5 py-2.5 rounded-xl text-white/60 font-medium hover:bg-white/5 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating || !formData.wigId || !formData.sellerId}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-medium shadow-md hover:shadow-lg hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Assignment
            </button>
          </div>
        </form>
      </Modal>

      {labelTarget && (
        <ShippingLabelModal
          assignment={labelTarget}
          onClose={() => setLabelTarget(null)}
        />
      )}
    </Layout>
  );
}
