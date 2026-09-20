import type { LucideIcon } from "lucide-react";
import clsx from "clsx";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color?: "brand" | "blue" | "violet" | "amber" | "rose";
}

const iconStyles = {
  brand: "bg-brand-50 text-brand-600 ring-brand-100",
  blue: "bg-sky-50 text-sky-600 ring-sky-100",
  violet: "bg-violet-50 text-violet-600 ring-violet-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
};

export default function StatCard({ title, value, icon: Icon, color = "brand" }: StatCardProps) {
  return (
    <div className="glass-card-solid p-3.5 hover:shadow-card transition-shadow duration-300">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-ink-subtle uppercase tracking-wide truncate">{title}</p>
          <p className="text-xl font-semibold text-ink mt-1 tracking-tight">{value}</p>
        </div>
        <div className={clsx("p-2 rounded-lg ring-1 shrink-0", iconStyles[color])}>
          <Icon className="w-4 h-4" strokeWidth={1.75} />
        </div>
      </div>
    </div>
  );
}
