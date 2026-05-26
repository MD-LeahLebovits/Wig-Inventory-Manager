import React, { useEffect, useRef, useState, useCallback } from "react";
import { BrowserMultiFormatReader, NotFoundException } from "@zxing/library";
import {
  Loader2, Camera, CameraOff, ScanLine, CheckCircle,
  RotateCcw, UserPlus, Package, X, RefreshCw, PackagePlus, PackageCheck
} from "lucide-react";
import { useGetSellers, useCreateAssignment, useUpdateAssignmentStatus } from "@workspace/api-client-react";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";

type ScanResult = {
  id: string;
  style: string;
  color: string;
  size: string;
  barcode: string | null;
  sellingPrice: number | null;
  status: string;
  createdAt: string;
  assignment?: {
    id: string;
    sellerId: string;
    sellerName: string | null;
    assignedAt: string;
  } | null;
};

type RegisterForm = {
  style: string;
  color: string;
  size: string;
  sellingPrice: string;
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function lookupBarcode(barcode: string): Promise<ScanResult | null> {
  const res = await fetch(`${BASE}/api/wigs/barcode/${encodeURIComponent(barcode)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Lookup failed");
  return res.json();
}

async function createWig(data: RegisterForm & { barcode: string }): Promise<ScanResult> {
  const res = await fetch(`${BASE}/api/wigs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      style: data.style,
      color: data.color,
      size: data.size,
      sellingPrice: parseFloat(data.sellingPrice),
      barcode: data.barcode,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to add wig");
  }
  return res.json();
}

type IncomingItem = {
  id: number;
  shipment_id: number;
  barcode: string;
  style: string;
  color: string;
  size: string;
  selling_price: string | null;
};

type Phase =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "loading"; barcode: string }
  | { kind: "not_found"; barcode: string }
  | { kind: "incoming"; item: IncomingItem }
  | { kind: "register"; barcode: string }
  | { kind: "result"; wig: ScanResult }
  | { kind: "success"; message: string; wig?: ScanResult };

const EMPTY_FORM: RegisterForm = { style: "", color: "", size: "", sellingPrice: "" };

export default function Scan() {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);

  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState("");
  const [selectedSellerId, setSelectedSellerId] = useState("");
  const [registerForm, setRegisterForm] = useState<RegisterForm>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const { data: sellers } = useGetSellers();
  const { mutate: createAssignment, isPending: isAssigning } = useCreateAssignment();
  const { mutate: updateStatus, isPending: isUpdating } = useUpdateAssignmentStatus();

  const handleBarcode = useCallback(async (barcode: string) => {
    if (!barcode.trim()) return;
    setPhase({ kind: "loading", barcode });
    try {
      const wig = await lookupBarcode(barcode.trim());
      if (!wig) {
        // Check if this barcode belongs to a pre-registered shipment
        const shipRes = await fetch(`${BASE}/api/shipments/barcode/${encodeURIComponent(barcode.trim())}`);
        if (shipRes.ok) {
          const item: IncomingItem = await shipRes.json();
          if (!item.received_at) {
            setPhase({ kind: "incoming", item });
            return;
          }
        }
        setPhase({ kind: "not_found", barcode });
      } else {
        setPhase({ kind: "result", wig });
      }
    } catch {
      toast({ title: "Lookup failed", description: "Could not reach the server.", variant: "destructive" });
      setPhase({ kind: "idle" });
    }
  }, [toast]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setPhase({ kind: "scanning" });
    setCameraActive(true);
    try {
      const reader = new BrowserMultiFormatReader();
      readerRef.current = reader;
      const devices = await BrowserMultiFormatReader.listVideoInputDevices();
      const deviceId = devices.find(d => /back|rear|environment/i.test(d.label))?.deviceId
        ?? devices[devices.length - 1]?.deviceId;
      await reader.decodeFromVideoDevice(deviceId ?? null, videoRef.current!, (result, err) => {
        if (result) {
          reader.reset();
          setCameraActive(false);
          handleBarcode(result.getText());
        }
        if (err && !(err instanceof NotFoundException)) console.warn("Scanner:", err);
      });
    } catch (err: any) {
      setCameraError(err?.message ?? "Camera not available");
      setCameraActive(false);
      setPhase({ kind: "idle" });
    }
  }, [handleBarcode]);

  const stopCamera = useCallback(() => {
    readerRef.current?.reset();
    readerRef.current = null;
    setCameraActive(false);
    setPhase({ kind: "idle" });
  }, []);

  useEffect(() => () => { readerRef.current?.reset(); }, []);

  const reset = () => {
    stopCamera();
    setPhase({ kind: "idle" });
    setManualBarcode("");
    setSelectedSellerId("");
    setRegisterForm(EMPTY_FORM);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualBarcode.trim()) handleBarcode(manualBarcode.trim());
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phase.kind !== "register") return;
    if (!registerForm.style || !registerForm.color || !registerForm.size || !registerForm.sellingPrice) return;
    setIsSaving(true);
    try {
      const newWig = await createWig({ ...registerForm, barcode: phase.barcode });
      setPhase({
        kind: "success",
        message: `"${newWig.style}" has been added to inventory.`,
        wig: newWig,
      });
      setRegisterForm(EMPTY_FORM);
    } catch (err: any) {
      toast({ title: "Failed to add wig", description: err.message, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssign = (wig: ScanResult) => {
    if (!selectedSellerId) return;
    createAssignment(
      { data: { wigId: wig.id, sellerId: selectedSellerId } },
      {
        onSuccess: () => {
          const seller = sellers?.find((s: any) => s.id === selectedSellerId);
          setPhase({ kind: "success", message: `"${wig.style}" assigned to ${(seller as any)?.name ?? "seller"}.` });
          setSelectedSellerId("");
        },
        onError: (err: any) => toast({ title: "Assignment failed", description: err.message, variant: "destructive" }),
      }
    );
  };

  const handleReturn = (assignmentId: string, wigName: string) => {
    updateStatus(
      { id: assignmentId, data: { status: "returned" } },
      {
        onSuccess: () => setPhase({ kind: "success", message: `"${wigName}" marked as returned.` }),
        onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" }),
      }
    );
  };

  const handleSold = (assignmentId: string, wigName: string) => {
    updateStatus(
      { id: assignmentId, data: { status: "sold" } },
      {
        onSuccess: () => setPhase({ kind: "success", message: `"${wigName}" marked as sold.` }),
        onError: (err: any) => toast({ title: "Update failed", description: err.message, variant: "destructive" }),
      }
    );
  };

  const inputClass = "w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all";

  return (
    <>
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-white/90">Scan Wig</h1>
        <p className="text-white/50 mt-1">Scan a barcode to add, assign, or return a wig.</p>
      </div>

      <div className="max-w-lg mx-auto space-y-5">

        {/* Camera scanner */}
        <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-lg shadow-black/40 overflow-hidden">
          <div className="relative bg-slate-900 aspect-video flex items-center justify-center">
            <video ref={videoRef} className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`} muted playsInline />
            {cameraActive && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative w-48 h-32">
                  <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-primary rounded-tl-sm" />
                  <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-primary rounded-tr-sm" />
                  <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-primary rounded-bl-sm" />
                  <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-primary rounded-br-sm" />
                  <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-primary/60 animate-pulse" />
                </div>
              </div>
            )}
            {!cameraActive && (
              <div className="text-white/50 flex flex-col items-center gap-2">
                <ScanLine className="w-12 h-12 text-white/30" />
                <span className="text-sm">{cameraError ?? "Camera preview"}</span>
              </div>
            )}
          </div>
          <div className="p-4 flex gap-3">
            {!cameraActive ? (
              <button onClick={startCamera} disabled={phase.kind === "loading"} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
                <Camera className="w-5 h-5" /> Start Camera
              </button>
            ) : (
              <button onClick={stopCamera} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white/5 text-white/70 rounded-xl font-medium hover:bg-white/10 transition-colors">
                <CameraOff className="w-5 h-5" /> Stop Camera
              </button>
            )}
          </div>
        </div>

        {/* Manual / USB input */}
        <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-sm shadow-black/40 p-4">
          <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Or enter barcode manually</p>
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <input
              type="text"
              value={manualBarcode}
              onChange={e => setManualBarcode(e.target.value)}
              placeholder="Scan with USB scanner or type barcode…"
              className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all"
              autoFocus
            />
            <button type="submit" disabled={!manualBarcode.trim() || phase.kind === "loading"} className="px-4 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
              Look up
            </button>
          </form>
        </div>

        {/* Loading */}
        {phase.kind === "loading" && (
          <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-sm shadow-black/40 p-8 flex flex-col items-center gap-3 text-white/50">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p>Looking up <span className="font-mono font-semibold text-white/80">{phase.barcode}</span>…</p>
          </div>
        )}

        {/* Incoming shipment wig — Receive into Inventory */}
        {phase.kind === "incoming" && (
          <div className="bg-[hsl(285,18%,11%)] border border-primary/30 rounded-2xl shadow-sm shadow-black/40 overflow-hidden">
            <div className="px-6 py-4 border-b border-primary/20 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/15">
                <PackageCheck className="w-6 h-6 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-white/90">Incoming Shipment Wig</p>
                <p className="text-sm text-white/50 mt-0.5">This barcode is pre-registered — tap to receive it into inventory</p>
              </div>
              <button onClick={reset} className="ml-auto p-1.5 rounded-lg text-white/40 hover:bg-white/10 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-6 py-4 space-y-3">
              <div className="grid grid-cols-3 gap-3 bg-white/5 rounded-xl p-4 border border-white/5">
                <div>
                  <p className="text-xs text-white/40 mb-1">Style</p>
                  <p className="font-semibold text-white/90 text-sm">{phase.item.style}</p>
                </div>
                <div>
                  <p className="text-xs text-white/40 mb-1">Color</p>
                  <p className="font-semibold text-white/90 text-sm">{phase.item.color}</p>
                </div>
                <div>
                  <p className="text-xs text-white/40 mb-1">Size</p>
                  <p className="font-semibold text-white/90 text-sm">{phase.item.size}</p>
                </div>
              </div>
              <p className="text-xs text-white/40 font-mono">Barcode: {phase.item.barcode}</p>
              {!phase.item.selling_price && (
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-white/70">Selling Price ($) <span className="text-red-400">*</span></label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Enter selling price"
                    value={registerForm.sellingPrice}
                    onChange={e => setRegisterForm(f => ({ ...f, sellingPrice: e.target.value }))}
                    className={inputClass}
                  />
                </div>
              )}
              <button
                disabled={isSaving || (!phase.item.selling_price && !registerForm.sellingPrice)}
                onClick={async () => {
                  setIsSaving(true);
                  const item = phase.item;
                  try {
                    const price = item.selling_price ? parseFloat(item.selling_price) : parseFloat(registerForm.sellingPrice);
                    const res = await fetch(`${BASE}/api/shipments/${item.shipment_id}/receive/${item.id}`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ sellingPrice: price }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error ?? "Failed to receive");
                    setPhase({
                      kind: "success",
                      message: `"${item.style}" has been received and added to inventory.`,
                    });
                  } catch (err: any) {
                    toast({ title: "Failed to receive wig", description: err.message, variant: "destructive" });
                  } finally {
                    setIsSaving(false);
                  }
                }}
                className="w-full py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <PackageCheck className="w-4 h-4" />}
                Receive into Inventory
              </button>
            </div>
          </div>
        )}

        {/* Not found — with Add to Inventory option */}
        {phase.kind === "not_found" && (
          <div className="bg-[hsl(285,18%,11%)] border border-amber-900/50 rounded-2xl shadow-sm shadow-black/40 overflow-hidden">
            <div className="p-6">
              <div className="flex items-start gap-3 mb-5">
                <Package className="w-8 h-8 text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white/90">Wig not found</p>
                  <p className="text-sm text-white/50 mt-0.5">
                    Barcode <span className="font-mono bg-white/5 px-1.5 py-0.5 rounded text-white/80">{phase.barcode}</span> is not in your inventory yet.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setPhase({ kind: "register", barcode: phase.barcode })}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors"
                >
                  <PackagePlus className="w-4 h-4" /> Add to Inventory
                </button>
                <button onClick={reset} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 text-white/60 font-medium hover:bg-white/5 transition-colors">
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Register new wig form */}
        {phase.kind === "register" && (
          <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-sm shadow-black/40 overflow-hidden">
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
              <div>
                <p className="font-semibold text-white/90">Add New Wig</p>
                <p className="text-xs text-white/50 mt-0.5 font-mono">Barcode: {phase.barcode}</p>
              </div>
              <button onClick={reset} className="p-1.5 rounded-lg text-white/40 hover:bg-white/10 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-1.5">
                  <label className="text-sm font-medium text-white/70">Style / Name <span className="text-red-400">*</span></label>
                  <input
                    required
                    value={registerForm.style}
                    onChange={e => setRegisterForm(f => ({ ...f, style: e.target.value }))}
                    placeholder="e.g. Charlie, Blake, Aimee"
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-white/70">Color <span className="text-red-400">*</span></label>
                  <input
                    required
                    value={registerForm.color}
                    onChange={e => setRegisterForm(f => ({ ...f, color: e.target.value }))}
                    placeholder="e.g. Blonde, Brown"
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-white/70">Size <span className="text-red-400">*</span></label>
                  <input
                    required
                    value={registerForm.size}
                    onChange={e => setRegisterForm(f => ({ ...f, size: e.target.value }))}
                    placeholder="e.g. 50, 54, 56"
                    className={inputClass}
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <label className="text-sm font-medium text-white/70">Selling Price ($) <span className="text-red-400">*</span></label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={registerForm.sellingPrice}
                    onChange={e => setRegisterForm(f => ({ ...f, sellingPrice: e.target.value }))}
                    placeholder="e.g. 450"
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setPhase({ kind: "not_found", barcode: phase.barcode })}
                  className="px-4 py-2.5 rounded-xl border border-white/10 text-white/60 font-medium hover:bg-white/5 transition-colors text-sm"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <PackagePlus className="w-4 h-4" />}
                  Add to Inventory
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Wig found — show details + actions */}
        {phase.kind === "result" && (
          <div className="bg-[hsl(285,18%,11%)] border border-white/10 rounded-2xl shadow-sm shadow-black/40 overflow-hidden">
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
              <div>
                <div className="font-semibold text-white/90 text-lg">{phase.wig.style}</div>
                <div className="text-sm text-white/50">{phase.wig.color} · Size {phase.wig.size}</div>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={phase.wig.status} />
                <button onClick={reset} className="p-1.5 rounded-lg text-white/40 hover:bg-white/10 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {phase.wig.barcode && (
              <div className="px-6 py-2 bg-white/5 border-b border-white/5 text-xs text-white/50 font-mono">
                Barcode: {phase.wig.barcode}
              </div>
            )}
            <div className="p-6 space-y-4">
              {phase.wig.status === "available" && (
                <div>
                  <p className="text-sm font-medium text-white/70 mb-2">Assign to seller</p>
                  <select
                    value={selectedSellerId}
                    onChange={e => setSelectedSellerId(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-[hsl(285,18%,15%)] text-white/80 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm mb-3"
                  >
                    <option value="">Select a seller…</option>
                    {sellers?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <button
                    onClick={() => handleAssign(phase.wig)}
                    disabled={!selectedSellerId || isAssigning}
                    className="w-full py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isAssigning ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                    Assign Wig
                  </button>
                </div>
              )}
              {phase.wig.status === "assigned" && phase.wig.assignment && (
                <div>
                  <p className="text-sm text-white/50 mb-1">Currently with</p>
                  <p className="font-semibold text-white/90 mb-1">{phase.wig.assignment.sellerName ?? "Unknown Seller"}</p>
                  <p className="text-xs text-white/40 mb-4">Since {formatDate(phase.wig.assignment.assignedAt)}</p>
                  <div className="flex gap-3">
                    <button onClick={() => handleReturn(phase.wig.assignment!.id, phase.wig.style)} disabled={isUpdating}
                      className="flex-1 py-2.5 bg-amber-900/40 text-amber-300 border border-amber-800/50 rounded-xl font-medium hover:bg-amber-900/60 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 text-sm">
                      {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />} Mark Returned
                    </button>
                    <button onClick={() => handleSold(phase.wig.assignment!.id, phase.wig.style)} disabled={isUpdating}
                      className="flex-1 py-2.5 bg-emerald-900/40 text-emerald-300 border border-emerald-800/50 rounded-xl font-medium hover:bg-emerald-900/60 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 text-sm">
                      {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />} Mark Sold
                    </button>
                  </div>
                </div>
              )}
              {(phase.wig.status === "sold" || phase.wig.status === "returned") && (
                <div className="text-center text-white/50 py-2">
                  <p className="text-sm">This wig has already been <strong className="text-white/80">{phase.wig.status}</strong>.</p>
                  <button onClick={reset} className="mt-3 text-primary text-sm font-medium hover:underline flex items-center gap-1 mx-auto">
                    <RefreshCw className="w-3.5 h-3.5" /> Scan another
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Success */}
        {phase.kind === "success" && (
          <div className="bg-emerald-900/20 border border-emerald-800/50 rounded-2xl shadow-sm shadow-black/40 p-6 flex flex-col items-center gap-4 text-center">
            <CheckCircle className="w-12 h-12 text-emerald-400" />
            <div>
              <p className="font-semibold text-emerald-300 text-lg">Done!</p>
              <p className="text-sm text-emerald-400/80 mt-1">{phase.message}</p>
            </div>
            {/* If a wig was just added, offer to assign it immediately */}
            {phase.wig && phase.wig.status === "available" && (
              <div className="w-full border-t border-emerald-800/50 pt-4 space-y-3">
                <p className="text-sm font-medium text-emerald-300">Assign it to a seller now?</p>
                <select
                  value={selectedSellerId}
                  onChange={e => setSelectedSellerId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-emerald-800/50 bg-[hsl(285,18%,15%)] text-white/80 focus:ring-2 focus:ring-primary/20 outline-none text-sm"
                >
                  <option value="">Select a seller…</option>
                  {sellers?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <button
                  onClick={() => handleAssign(phase.wig!)}
                  disabled={!selectedSellerId || isAssigning}
                  className="w-full py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isAssigning ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  Assign Now
                </button>
              </div>
            )}
            <button onClick={reset} className="flex items-center gap-2 px-5 py-2.5 bg-white/5 border border-emerald-800/50 text-emerald-300 rounded-xl font-medium hover:bg-white/10 transition-colors">
              <ScanLine className="w-4 h-4" /> Scan Another
            </button>
          </div>
        )}
      </div>
    </>
  );
}
