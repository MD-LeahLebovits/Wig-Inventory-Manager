import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toLowerCase();
  
  const variants: Record<string, string> = {
    available:  "bg-[hsl(285,18%,13%)] text-primary border-primary/20",
    pending:    "bg-orange-900/40 text-orange-300 border-orange-800/50",
    dispatched: "bg-blue-900/40 text-blue-300 border-blue-800/50",
    assigned:   "bg-emerald-900/40 text-emerald-300 border-emerald-800/50",
    sold:       "bg-teal-900/40 text-teal-300 border-teal-800/50",
    returned:   "bg-amber-900/40 text-amber-300 border-amber-800/50",
  };

  const currentVariant = variants[normalized] || "bg-white/5 text-white/70 border-white/10";

  return (
    <span className={cn("px-2.5 py-1 rounded-full text-xs font-semibold border", currentVariant)}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}
