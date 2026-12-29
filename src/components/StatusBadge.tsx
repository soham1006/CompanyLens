import type { CompanyStatus } from "@/types/company";

interface StatusBadgeProps {
  status: CompanyStatus;
}

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  Active: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
  Amalgamated: {
    badge: "bg-amber-50 text-amber-900 border-amber-200",
    dot: "bg-amber-600",
  },
  "Under Liquidation": {
    badge: "bg-orange-50 text-orange-900 border-orange-200",
    dot: "bg-orange-600",
  },
  "Strike Off": {
    badge: "bg-rose-50 text-rose-800 border-rose-200",
    dot: "bg-rose-600",
  },
};

const FALLBACK_STYLE = {
  badge: "bg-slate-100 text-slate-800 border-slate-300",
  dot: "bg-slate-500",
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] ?? FALLBACK_STYLE;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.badge}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${style.dot}`}
      />
      {status}
    </span>
  );
}
