import React, { useEffect, useRef, useState, useCallback } from "react";
import { BrowserMultiFormatReader, NotFoundException } from "@zxing/library";
import { Loader2, Camera, CameraOff, ScanLine, CheckCircle, RotateCcw, UserPlus, Package, X, RefreshCw } from "lucide-react";
import { useGetSellers, useCreateAssignment, useUpdateAssignmentStatus } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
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

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function lookupBarcode(barcode: string): Promise<ScanResult | null> {
  const res = await fetch(`${BASE}/api/wigs/barcode/${encodeURIComponent(barcode)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Lookup failed");
  return res.json();
}

type Phase =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "loading"; barcode: string }
  | { kind: "not_found"; barcode: string }
  | { kind: "result"; wig: ScanResult }
  | { kind: "assign"; wig: ScanResult }
  | { kind: "success"; message: string };

export default function Scan() {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const manualRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState("");
  const [selectedSellerId, setSelectedSellerId] = useState("");

  const { data: sellers } = useGetSellers();
  const { mutate: createAssignment, isPending: isAssigning } = useCreateAssignment();
  const { mutate: updateStatus, isPending: isUpdating } = useUpdateAssignmentStatus();

  const handleBarcode = useCallback(async (barcode: string) => {
    if (!barcode.trim()) return;
    setPhase({ kind: "loading", barcode });
    try {
      const wig = await lookupBarcode(barcode.trim());
      if (!wig) {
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
        if (err && !(err instanceof NotFoundException)) {
          console.warn("Scanner error:", err);
        }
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
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualBarcode.trim()) {
      handleBarcode(manualBarcode.trim());
    }
  };

  const handleAssign = () => {
    if (phase.kind !== "result" && phase.kind !== "assign") return;
    const wig = phase.kind === "result" ? phase.wig : (phase as any).wig;
    if (!selectedSellerId) return;
    createAssignment(
      { data: { wigId: wig.id, sellerId: selectedSellerId } },
      {
        onSuccess: () => {
          const seller = sellers?.find((s: any) => s.id === selectedSellerId);
          setPhase({ kind: "success", message: `"${wig.style}" assigned to ${(seller as any)?.name ?? "seller"}.` });
          setSelectedSellerId("");
        },
        onError: (err: any) => {
          toast({ title: "Assignment failed", description: err.message, variant: "destructive" });
        }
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

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-slate-900">Scan Wig</h1>
        <p className="text-slate-500 mt-1">Scan a barcode to assign, return, or look up a wig.</p>
      </div>

      <div className="max-w-lg mx-auto space-y-5">

        {/* Camera scanner card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
          <div className="relative bg-slate-900 aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`}
              muted
              playsInline
            />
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
              <div className="text-slate-500 flex flex-col items-center gap-2">
                <ScanLine className="w-12 h-12 text-slate-600" />
                <span className="text-sm">{cameraError ?? "Camera preview"}</span>
              </div>
            )}
          </div>

          <div className="p-4 flex gap-3">
            {!cameraActive ? (
              <button
                onClick={startCamera}
                disabled={phase.kind === "loading"}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <Camera className="w-5 h-5" />
                Start Camera
              </button>
            ) : (
              <button
                onClick={stopCamera}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-medium hover:bg-slate-200 transition-colors"
              >
                <CameraOff className="w-5 h-5" />
                Stop Camera
              </button>
            )}
          </div>
        </div>

        {/* Manual / USB scanner input */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Or enter barcode manually</p>
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <input
              ref={manualRef}
              type="text"
              value={manualBarcode}
              onChange={e => setManualBarcode(e.target.value)}
              placeholder="Scan with USB scanner or type barcode…"
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all"
              autoFocus
            />
            <button
              type="submit"
              disabled={!manualBarcode.trim() || phase.kind === "loading"}
              className="px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              Look up
            </button>
          </form>
        </div>

        {/* Result panel */}
        {phase.kind === "loading" && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 flex flex-col items-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p>Looking up barcode <span className="font-mono font-semibold">{phase.barcode}</span>…</p>
          </div>
        )}

        {phase.kind === "not_found" && (
          <div className="bg-white border border-amber-200 rounded-2xl shadow-sm p-6">
            <div className="flex items-start gap-3 mb-4">
              <Package className="w-8 h-8 text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-800">Wig not found</p>
                <p className="text-sm text-slate-500 mt-0.5">Barcode <span className="font-mono">{phase.barcode}</span> is not in the inventory.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={reset} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 transition-colors text-sm flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4" /> Scan again
              </button>
            </div>
          </div>
        )}

        {phase.kind === "result" && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900 text-lg">{phase.wig.style}</div>
                <div className="text-sm text-slate-500">{phase.wig.color} · Size {phase.wig.size}</div>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={phase.wig.status} />
                <button onClick={reset} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {phase.wig.barcode && (
              <div className="px-6 py-2 bg-slate-50 border-b border-slate-100 text-xs text-slate-500 font-mono">
                Barcode: {phase.wig.barcode}
              </div>
            )}

            <div className="p-6 space-y-4">
              {phase.wig.status === "available" && (
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-2">Assign to seller</p>
                  <select
                    value={selectedSellerId}
                    onChange={e => setSelectedSellerId(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm mb-3"
                  >
                    <option value="">Select a seller…</option>
                    {sellers?.map((s: any) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <button
                    onClick={handleAssign}
                    disabled={!selectedSellerId || isAssigning}
                    className="w-full py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isAssigning ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                    Assign Wig
                  </button>
                </div>
              )}

              {phase.wig.status === "assigned" && phase.wig.assignment && (
                <div>
                  <p className="text-sm text-slate-500 mb-1">Currently with</p>
                  <p className="font-semibold text-slate-800 mb-1">{phase.wig.assignment.sellerName ?? "Unknown Seller"}</p>
                  <p className="text-xs text-slate-400 mb-4">Since {formatDate(phase.wig.assignment.assignedAt)}</p>
                  <div className="flex gap-3">
                    <button
                      onClick={() => handleReturn(phase.wig.assignment!.id, phase.wig.style)}
                      disabled={isUpdating}
                      className="flex-1 py-2.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl font-medium hover:bg-amber-100 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                    >
                      {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                      Mark Returned
                    </button>
                    <button
                      onClick={() => handleSold(phase.wig.assignment!.id, phase.wig.style)}
                      disabled={isUpdating}
                      className="flex-1 py-2.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl font-medium hover:bg-emerald-100 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                    >
                      {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                      Mark Sold
                    </button>
                  </div>
                </div>
              )}

              {(phase.wig.status === "sold" || phase.wig.status === "returned") && (
                <div className="text-center text-slate-500 py-2">
                  <p className="text-sm">This wig has already been <strong>{phase.wig.status}</strong>.</p>
                  <button onClick={reset} className="mt-3 text-primary text-sm font-medium hover:underline flex items-center gap-1 mx-auto">
                    <RefreshCw className="w-3.5 h-3.5" /> Scan another
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {phase.kind === "success" && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl shadow-sm p-6 flex flex-col items-center gap-4 text-center">
            <CheckCircle className="w-12 h-12 text-emerald-500" />
            <div>
              <p className="font-semibold text-emerald-800 text-lg">Done!</p>
              <p className="text-sm text-emerald-700 mt-1">{phase.message}</p>
            </div>
            <button
              onClick={reset}
              className="mt-1 flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
            >
              <ScanLine className="w-4 h-4" /> Scan Another
            </button>
          </div>
        )}
      </div>
    </Layout>
  );
}
