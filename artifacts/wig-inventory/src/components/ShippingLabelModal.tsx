import { useState, useRef } from "react";
import { Printer, X, Package, MapPin } from "lucide-react";

interface ShippingLabelProps {
  assignment: {
    id: string;
    wig?: {
      name?: string;
      style?: string;
      color?: string;
      size?: string;
    };
    seller?: {
      firstName?: string;
      lastName?: string;
      name?: string;
      phone?: string | null;
      email?: string | null;
      workAddress?: string | null;
      homeAddress?: string | null;
    };
  };
  onClose: () => void;
}

const FROM_NAME = "It's All About Hair";
const FROM_LINE1 = "natureal Paris";
const FROM_LINE2 = "1234 Beauty Blvd";
const FROM_CITY = "Los Angeles, CA 90001";
const FROM_PHONE = "(555) 000-0000";

function generateTrackingNumber(assignmentId: string) {
  const hex = assignmentId.replace(/-/g, "").toUpperCase().slice(0, 12);
  return `1Z${hex.slice(0, 3)} ${hex.slice(3, 6)} ${hex.slice(6, 10)} ${hex.slice(10)}`;
}

export function ShippingLabelModal({ assignment, onClose }: ShippingLabelProps) {
  const seller = assignment.seller;
  const wig = assignment.wig;
  const labelRef = useRef<HTMLDivElement>(null);

  const hasWork = !!(seller?.workAddress?.trim());
  const hasHome = !!(seller?.homeAddress?.trim());
  const defaultAddr = hasWork ? "work" : hasHome ? "home" : "work";
  const [addrType, setAddrType] = useState<"work" | "home">(defaultAddr);

  const toAddress = addrType === "work" ? seller?.workAddress : seller?.homeAddress;
  const tracking = generateTrackingNumber(assignment.id);

  const deliveryUrl = `${window.location.origin}/api/assignments/${assignment.id}/deliver`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(deliveryUrl)}&size=80x80&format=png&margin=0`;

  const handlePrint = () => {
    const labelHtml = labelRef.current?.innerHTML ?? "";
    const win = window.open("", "_blank", "width=600,height=500");
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>UPS Shipping Label</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; background: white; }
    @page { size: 4in 6in; margin: 0; }
    .label-outer { width: 4in; height: 6in; border: 2px solid #000; padding: 0.15in; display: flex; flex-direction: column; gap: 0; background: white; }
    .label-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 6px; }
    .label-header .brand { font-size: 11pt; font-weight: 900; letter-spacing: 1px; }
    .label-header .service { font-size: 9pt; font-weight: bold; color: #222; border: 2px solid #000; padding: 2px 8px; border-radius: 2px; }
    .section { border: 1.5px solid #000; padding: 6px 8px; margin-bottom: 5px; border-radius: 2px; }
    .section-label { font-size: 7pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: #555; margin-bottom: 2px; }
    .from-name { font-size: 10pt; font-weight: bold; }
    .from-detail { font-size: 9pt; color: #333; line-height: 1.4; }
    .to-name { font-size: 14pt; font-weight: 900; line-height: 1.2; }
    .to-addr { font-size: 11pt; font-weight: bold; color: #111; line-height: 1.5; margin-top: 3px; }
    .barcode-area { border: 1.5px solid #000; text-align: center; padding: 8px 6px 4px; margin-bottom: 5px; border-radius: 2px; }
    .barcode-bars { display: flex; justify-content: center; align-items: flex-end; gap: 1px; height: 40px; margin-bottom: 4px; }
    .bar { background: #000; width: 2px; }
    .tracking-num { font-size: 10pt; font-weight: bold; letter-spacing: 2px; font-family: monospace; }
    .wig-detail { font-size: 8pt; color: #444; }
    .footer { border-top: 1.5px solid #000; padding-top: 5px; font-size: 7pt; color: #555; display: flex; justify-content: space-between; margin-top: auto; }
  </style>
</head>
<body>${labelHtml}</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 300);
  };

  const barHeights = [30,20,40,15,35,25,40,20,30,15,40,25,30,20,35,40,15,30,25,40,20,35,15,30,40,25];

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[hsl(260,18%,12%)] border border-white/10 rounded-2xl shadow-2xl w-full max-w-xl">

        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <Printer className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="font-semibold text-white">UPS Shipping Label</h2>
              <p className="text-xs text-white/40 mt-0.5">Preview &amp; print for {seller?.name || "seller"}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/5 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Address selector */}
        {(hasWork || hasHome) && (
          <div className="px-6 py-3 border-b border-white/10 flex items-center gap-3">
            <MapPin className="w-4 h-4 text-white/40 shrink-0" />
            <span className="text-sm text-white/60 mr-2">Ship to:</span>
            {hasWork && (
              <button
                onClick={() => setAddrType("work")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${addrType === "work" ? "bg-primary text-primary-foreground border-primary" : "bg-white/5 text-white/50 border-white/10 hover:bg-white/10"}`}
              >
                Work Address
              </button>
            )}
            {hasHome && (
              <button
                onClick={() => setAddrType("home")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${addrType === "home" ? "bg-primary text-primary-foreground border-primary" : "bg-white/5 text-white/50 border-white/10 hover:bg-white/10"}`}
              >
                Home Address
              </button>
            )}
          </div>
        )}

        {/* Label Preview */}
        <div className="p-6">
          {!toAddress ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3 text-white/40">
              <MapPin className="w-10 h-10 text-white/20" />
              <p className="text-sm">No address on file for this seller.</p>
              <p className="text-xs">Add an address in the Sellers directory first.</p>
            </div>
          ) : (
            <div
              ref={labelRef}
              className="label-outer bg-white text-black border-2 border-black"
              style={{
                width: "100%",
                fontFamily: "Arial, sans-serif",
                padding: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "0",
                minHeight: "380px",
              }}
            >
              {/* UPS Header */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "2px solid #000", paddingBottom: "6px", marginBottom: "8px" }}>
                <div style={{ fontWeight: 900, fontSize: "14px", letterSpacing: "1px" }}>📦 UPS</div>
                <div style={{ fontWeight: 900, fontSize: "11px", border: "2px solid #000", padding: "2px 10px", borderRadius: "2px" }}>GROUND</div>
              </div>

              {/* FROM */}
              <div style={{ border: "1.5px solid #000", padding: "6px 8px", marginBottom: "6px", borderRadius: "2px" }}>
                <div style={{ fontSize: "8px", fontWeight: "bold", textTransform: "uppercase", color: "#666", marginBottom: "2px" }}>FROM</div>
                <div style={{ fontWeight: "bold", fontSize: "11px" }}>{FROM_NAME}</div>
                <div style={{ fontSize: "10px", color: "#333", lineHeight: "1.5" }}>
                  {FROM_LINE1}<br />{FROM_LINE2}<br />{FROM_CITY}<br />{FROM_PHONE}
                </div>
              </div>

              {/* TO */}
              <div style={{ border: "2px solid #000", padding: "8px", marginBottom: "6px", borderRadius: "2px", background: "#f9f9f9" }}>
                <div style={{ fontSize: "8px", fontWeight: "bold", textTransform: "uppercase", color: "#666", marginBottom: "3px" }}>SHIP TO</div>
                <div style={{ fontWeight: 900, fontSize: "16px", lineHeight: "1.2" }}>{seller?.name || ""}</div>
                {seller?.phone && <div style={{ fontSize: "10px", color: "#444", marginTop: "2px" }}>{seller.phone}</div>}
                <div style={{ fontWeight: "bold", fontSize: "12px", lineHeight: "1.6", marginTop: "4px", whiteSpace: "pre-line" }}>{toAddress}</div>
              </div>

              {/* Barcode */}
              <div style={{ border: "1.5px solid #000", textAlign: "center", padding: "8px 6px 5px", marginBottom: "6px", borderRadius: "2px" }}>
                <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: "1px", height: "40px", marginBottom: "4px" }}>
                  {barHeights.map((h, i) => (
                    <div key={i} style={{ background: "#000", width: i % 3 === 0 ? "3px" : "1.5px", height: `${h}px` }} />
                  ))}
                </div>
                <div style={{ fontFamily: "monospace", fontWeight: "bold", fontSize: "11px", letterSpacing: "2px" }}>{tracking}</div>
              </div>

              {/* Wig detail + QR side by side */}
              <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                <div style={{ flex: 1, border: "1px solid #ccc", padding: "5px 8px", borderRadius: "2px", background: "#fafafa" }}>
                  <div style={{ fontSize: "8px", fontWeight: "bold", textTransform: "uppercase", color: "#888", marginBottom: "2px" }}>Contents</div>
                  <div style={{ fontSize: "10px", color: "#333" }}>
                    {[(wig?.name ?? wig?.style), wig?.color, wig?.size ? `Size ${wig.size}` : null].filter(Boolean).join(" · ")}
                  </div>
                </div>
                {/* Delivery QR */}
                <div style={{ border: "1.5px solid #000", padding: "5px 6px", borderRadius: "2px", background: "#fff", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", flexShrink: 0 }}>
                  <img src={qrUrl} alt="Delivery QR" width={64} height={64} style={{ display: "block" }} />
                  <div style={{ fontSize: "7px", fontWeight: "bold", textTransform: "uppercase", color: "#555", letterSpacing: "0.3px", textAlign: "center" }}>Scan on Receipt</div>
                </div>
              </div>

              {/* Footer */}
              <div style={{ borderTop: "1px solid #ccc", paddingTop: "5px", marginTop: "auto", display: "flex", justifyContent: "space-between", fontSize: "8px", color: "#888" }}>
                <span>natureal Paris · {FROM_LINE2}, {FROM_CITY}</span>
                <span>{new Date().toLocaleDateString()}</span>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-6 pb-5 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-white/60 font-medium hover:bg-white/5 transition-colors text-sm"
          >
            Cancel
          </button>
          {toAddress && (
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 text-black font-semibold text-sm shadow-lg shadow-amber-500/20 hover:bg-amber-400 transition-all"
            >
              <Printer className="w-4 h-4" />
              Print Label
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
