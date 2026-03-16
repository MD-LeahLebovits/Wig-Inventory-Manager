import React, { useState, useMemo } from "react";
import { Plus, Trash2, Loader2, Users, Phone, MessageSquare, Mail, X, Search } from "lucide-react";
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

type Seller = {
  id: string;
  name: string;
  contactInfo: string;
  phone1?: string | null;
  phone2?: string | null;
  email?: string | null;
  createdAt: string;
};

function stripPhone(raw: string) {
  return raw.replace(/\D/g, "");
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-5 h-5" fill="currentColor">
      <path d="M16 3C9.373 3 4 8.373 4 15c0 2.385.668 4.61 1.832 6.5L4 29l7.703-1.817A12.94 12.94 0 0 0 16 27c6.627 0 12-5.373 12-12S22.627 3 16 3zm0 22.917c-2.074 0-4.01-.572-5.668-1.566l-.405-.242-4.573 1.078 1.104-4.45-.265-.43A10.91 10.91 0 0 1 5.083 15C5.083 8.97 9.97 4.083 16 4.083S26.917 8.97 26.917 15 22.03 25.917 16 25.917zm6.006-8.178c-.33-.165-1.946-.96-2.248-1.07-.302-.11-.522-.165-.742.165-.22.33-.85 1.07-1.043 1.29-.192.22-.385.247-.714.082-.33-.165-1.39-.512-2.648-1.633-.978-.873-1.638-1.95-1.83-2.28-.193-.33-.021-.508.145-.672.15-.148.33-.385.495-.578.165-.192.22-.33.33-.55.11-.22.055-.413-.027-.578-.083-.165-.742-1.788-1.017-2.45-.268-.644-.54-.556-.742-.566l-.632-.01c-.22 0-.577.082-.88.413-.302.33-1.154 1.128-1.154 2.75s1.182 3.19 1.347 3.41c.165.22 2.327 3.553 5.641 4.982.789.34 1.405.543 1.885.695.792.252 1.513.217 2.083.132.635-.096 1.946-.795 2.22-1.563.275-.77.275-1.43.193-1.563-.082-.137-.302-.22-.632-.385z" />
    </svg>
  );
}

function ContactPanel({ seller, onClose }: { seller: Seller; onClose: () => void }) {
  const phones = [seller.phone1, seller.phone2].filter(Boolean) as string[];
  const email = seller.email;

  const actions: { label: string; sublabel?: string; icon: React.ReactNode; href: string; color: string }[] = [];

  phones.forEach((phone) => {
    const digits = stripPhone(phone);
    actions.push({
      label: "Call",
      sublabel: phone,
      icon: <Phone className="w-5 h-5" />,
      href: `tel:${digits}`,
      color: "bg-green-900/40 text-green-300 hover:bg-green-900/60 border border-green-800/50",
    });
    actions.push({
      label: "Text",
      sublabel: phone,
      icon: <MessageSquare className="w-5 h-5" />,
      href: `sms:${digits}`,
      color: "bg-blue-900/40 text-blue-300 hover:bg-blue-900/60 border border-blue-800/50",
    });
    actions.push({
      label: "WhatsApp",
      sublabel: phone,
      icon: <WhatsAppIcon />,
      href: `https://wa.me/${digits}`,
      color: "bg-emerald-900/40 text-emerald-300 hover:bg-emerald-900/60 border border-emerald-800/50",
    });
  });

  if (email) {
    actions.push({
      label: "Email",
      sublabel: email,
      icon: <Mail className="w-5 h-5" />,
      href: `mailto:${email}`,
      color: "bg-purple-900/40 text-purple-300 hover:bg-purple-900/60 border border-purple-800/50",
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-2xl shadow-black/40 w-full max-w-sm p-6 z-10"
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-lg font-display">
            {seller.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-semibold text-white/90 text-base">{seller.name}</div>
            <div className="text-xs text-white/50">Contact options</div>
          </div>
        </div>

        {actions.length === 0 ? (
          <p className="text-sm text-white/50 text-center py-4">No contact info available for this seller.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {actions.map((action, i) => (
              <a
                key={i}
                href={action.href}
                target={action.href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${action.color}`}
              >
                {action.icon}
                <div className="min-w-0">
                  <div className="font-semibold text-sm">{action.label}</div>
                  {action.sublabel && (
                    <div className="text-xs opacity-70 truncate">{action.sublabel}</div>
                  )}
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Sellers() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: sellers, isLoading } = useGetSellers();
  const { mutate: createSeller, isPending: isCreating } = useCreateSeller();
  const { mutate: deleteSeller } = useDeleteSeller();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedSeller, setSelectedSeller] = useState<Seller | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState({ name: "", contactInfo: "" });

  const filteredSellers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return sellers ?? [];
    return (sellers ?? []).filter((s: any) =>
      s.name?.toLowerCase().includes(q) ||
      s.phone1?.toLowerCase().includes(q) ||
      s.phone2?.toLowerCase().includes(q) ||
      s.email?.toLowerCase().includes(q) ||
      s.contactInfo?.toLowerCase().includes(q)
    );
  }, [sellers, searchQuery]);

  const hasAnyFilter = searchQuery.trim().length > 0;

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

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-white/90">Sellers Directory</h1>
          <p className="text-white/50 mt-1">Click any seller to call, text, email, or WhatsApp them.</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          Add Seller
        </button>
      </div>

      {/* Search bar */}
      <div className="flex gap-3 mb-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone, or email…"
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 shadow-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all"
          />
        </div>
        {hasAnyFilter && (
          <button
            onClick={() => setSearchQuery("")}
            className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-white/10 bg-[hsl(285,18%,11%)] text-sm font-medium text-white/50 hover:text-red-400 hover:border-red-900/50 transition-all shadow-sm"
          >
            <X className="w-4 h-4" />
            Clear
          </button>
        )}
      </div>

      {/* Results count */}
      {!isLoading && (
        <p className="text-xs text-white/40 mb-3">
          Showing <span className="font-semibold text-white/60">{filteredSellers.length}</span> of{" "}
          <span className="font-semibold text-white/60">{sellers?.length ?? 0}</span> sellers
        </p>
      )}

      <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-xl shadow-black/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 border-b border-white/10 text-white/50 font-semibold uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4">Seller</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Joined</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-white/40 mx-auto" />
                  </td>
                </tr>
              ) : filteredSellers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-16 text-center text-white/50">
                    <Users className="w-12 h-12 text-white/30 mx-auto mb-3" />
                    {hasAnyFilter ? (
                      <>
                        <p className="text-lg font-medium text-white/70">No results found</p>
                        <p className="mb-3">Try a different name, phone number, or email.</p>
                        <button onClick={() => setSearchQuery("")} className="text-primary text-sm font-medium hover:underline">Clear search</button>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-medium text-white/70">No sellers found</p>
                        <p>Add your first seller partner.</p>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                filteredSellers.map((seller: any) => (
                  <tr
                    key={seller.id}
                    className="table-row-hover cursor-pointer"
                    onClick={() => setSelectedSeller(seller)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold font-display">
                          {seller.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="font-semibold text-white/90">{seller.name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-white/60">
                      <div className="flex flex-wrap items-center gap-2">
                        {seller.phone1 && (
                          <span className="inline-flex items-center gap-1 text-xs bg-green-900/40 text-green-300 border border-green-800/50 px-2 py-1 rounded-lg">
                            <Phone className="w-3 h-3" /> {seller.phone1}
                          </span>
                        )}
                        {seller.phone2 && (
                          <span className="inline-flex items-center gap-1 text-xs bg-blue-900/40 text-blue-300 border border-blue-800/50 px-2 py-1 rounded-lg">
                            <Phone className="w-3 h-3" /> {seller.phone2}
                          </span>
                        )}
                        {seller.email && (
                          <span className="inline-flex items-center gap-1 text-xs bg-purple-900/40 text-purple-300 border border-purple-800/50 px-2 py-1 rounded-lg">
                            <Mail className="w-3 h-3" /> {seller.email}
                          </span>
                        )}
                        {!seller.phone1 && !seller.phone2 && !seller.email && (
                          <span className="text-xs text-white/30 italic">No contact info</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-white/50">{formatDate(seller.createdAt)}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={(e) => handleDelete(seller.id, e)}
                        className="p-2 text-white/40 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors inline-flex"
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

      {selectedSeller && (
        <ContactPanel seller={selectedSeller} onClose={() => setSelectedSeller(null)} />
      )}

      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add New Seller"
        description="Add a new partner to your distribution network."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/70">Seller Name</label>
            <input
              required
              className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:bg-[hsl(285,18%,17%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
              placeholder="e.g. Sarah Goldberg"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/70">Phone / Contact</label>
            <input
              required
              className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:bg-[hsl(285,18%,17%)] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
              placeholder="e.g. (718) 555-0100"
              value={formData.contactInfo}
              onChange={e => setFormData({ ...formData, contactInfo: e.target.value })}
            />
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
              Save Seller
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
