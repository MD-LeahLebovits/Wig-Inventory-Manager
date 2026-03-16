import React, { useState, useMemo } from "react";
import { Plus, Trash2, Loader2, PackageX, Search, SlidersHorizontal, X } from "lucide-react";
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

const EMPTY_FILTERS = { status: "", color: "", size: "" };

export default function Inventory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: wigs, isLoading } = useGetWigs();
  const { mutate: createWig, isPending: isCreating } = useCreateWig();
  const { mutate: deleteWig } = useDeleteWig();
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [formData, setFormData] = useState({
    style: "",
    color: "",
    size: "",
    costPrice: "",
    sellingPrice: "",
  });

  const setFilter = (key: keyof typeof EMPTY_FILTERS, value: string) =>
    setFilters(f => ({ ...f, [key]: value }));

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const hasAnyFilter = searchQuery.trim() || activeFilterCount > 0;

  const filterOptions = useMemo(() => {
    const all = wigs ?? [];
    const unique = (arr: (string | undefined | null)[]) =>
      [...new Set(arr.filter(Boolean))].sort() as string[];
    return {
      statuses: unique(all.map(w => w.status)),
      colors: unique(all.map(w => w.color)),
      sizes: unique(all.map(w => w.size)),
    };
  }, [wigs]);

  const filteredWigs = useMemo(() => {
    return (wigs ?? []).filter(w => {
      const q = searchQuery.toLowerCase().trim();
      if (q && !(
        w.style?.toLowerCase().includes(q) ||
        w.color?.toLowerCase().includes(q) ||
        w.size?.toLowerCase().includes(q)
      )) return false;
      if (filters.status && w.status !== filters.status) return false;
      if (filters.color && w.color !== filters.color) return false;
      if (filters.size && w.size !== filters.size) return false;
      return true;
    });
  }, [wigs, searchQuery, filters]);

  const clearAll = () => {
    setSearchQuery("");
    setFilters(EMPTY_FILTERS);
  };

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

  const selectClass = "w-full px-3 py-2 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all appearance-none cursor-pointer";

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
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

      {/* Search + Filter bar */}
      <div className="flex gap-3 mb-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by style, color, or size…"
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 shadow-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all"
          />
        </div>
        <button
          onClick={() => setShowFilters(f => !f)}
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-all shadow-sm ${
            showFilters || activeFilterCount > 0
              ? "bg-primary text-primary-foreground border-primary shadow-primary/20"
              : "bg-[hsl(285,18%,11%)] border-white/10 text-white/60 hover:border-primary hover:text-primary"
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="ml-1 bg-[hsl(285,18%,11%)] text-primary text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </button>
        {hasAnyFilter && (
          <button
            onClick={clearAll}
            className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-white/10 bg-[hsl(285,18%,11%)] text-sm font-medium text-white/50 hover:text-red-400 hover:border-red-900/50 transition-all shadow-sm"
          >
            <X className="w-4 h-4" />
            Clear
          </button>
        )}
      </div>

      {/* Filter dropdowns */}
      {showFilters && (
        <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-sm p-4 mb-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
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
        </div>
      )}

      {/* Active filter chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {Object.entries(filters).map(([key, val]) =>
            val ? (
              <span key={key} className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/20 text-primary rounded-full text-xs font-semibold">
                {key.charAt(0).toUpperCase() + key.slice(1)}: {val}
                <button onClick={() => setFilter(key as keyof typeof EMPTY_FILTERS, "")} className="hover:text-primary/60">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ) : null
          )}
        </div>
      )}

      {/* Results count */}
      {!isLoading && (
        <p className="text-xs text-white/40 mb-3">
          Showing <span className="font-semibold text-white/60">{filteredWigs.length}</span> of{" "}
          <span className="font-semibold text-white/60">{wigs?.length ?? 0}</span> items
        </p>
      )}

      <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-xl shadow-black/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 border-b border-white/10 text-white/50 font-semibold uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4">Style &amp; Details</th>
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
              ) : filteredWigs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-white/50">
                    <PackageX className="w-12 h-12 text-white/30 mx-auto mb-3" />
                    {hasAnyFilter ? (
                      <>
                        <p className="text-lg font-medium text-white/70">No results found</p>
                        <p className="mb-3">Try adjusting your search or filters.</p>
                        <button onClick={clearAll} className="text-primary text-sm font-medium hover:underline">Clear all filters</button>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-medium text-white/70">No wigs found</p>
                        <p>Add your first wig to get started.</p>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                filteredWigs.map((wig) => (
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
              className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:bg-[hsl(285,18%,17%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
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
                className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:bg-[hsl(285,18%,17%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                placeholder="e.g. 1B, 613"
                value={formData.color}
                onChange={e => setFormData({ ...formData, color: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-white/70">Size/Length</label>
              <input
                required
                className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:bg-[hsl(285,18%,17%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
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
                className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:bg-[hsl(285,18%,17%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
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
                className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:bg-[hsl(285,18%,17%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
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
