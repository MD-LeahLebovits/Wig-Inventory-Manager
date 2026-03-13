import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toLowerCase();
  
  const variants: Record<string, string> = {
    available: "bg-emerald-100 text-emerald-800 border-emerald-200",
    assigned: "bg-blue-100 text-blue-800 border-blue-200",
    sold: "bg-purple-100 text-purple-800 border-purple-200",
    returned: "bg-amber-100 text-amber-800 border-amber-200",
  };

  const currentVariant = variants[normalized] || "bg-slate-100 text-slate-800 border-slate-200";

  return (
    <span className={cn("px-2.5 py-1 rounded-full text-xs font-semibold border", currentVariant)}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}
