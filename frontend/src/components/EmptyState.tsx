import type { LucideIcon } from "lucide-react";
import clsx from "clsx";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={clsx(
        "flex flex-col items-center justify-center text-center animate-fade-up",
        compact ? "py-6 px-4" : "py-8 px-4",
        className
      )}
    >
      <div className="relative mb-3">
        <div className="relative w-14 h-14 rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 border border-brand-200/50 flex items-center justify-center">
          <Icon className="w-7 h-7 text-brand-600" strokeWidth={1.5} />
        </div>
      </div>
      <h3 className="text-sm font-semibold text-ink mb-1">{title}</h3>
      <p className="text-xs text-ink-subtle max-w-xs leading-relaxed">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
