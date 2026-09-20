import clsx from "clsx";
import { CheckCircle2, MessageSquare, Send, XCircle } from "lucide-react";
import type { DashboardStats } from "../types";

interface EngagementStatsProps {
  stats: DashboardStats;
}

export default function EngagementStats({ stats }: EngagementStatsProps) {
  const total = stats.total_sent || 0;
  const deliveredPct = total > 0 ? Math.round((stats.total_delivered / total) * 100) : 0;
  const failedPct = total > 0 ? Math.round((stats.total_failed / total) * 100) : 0;
  const sentPct = total > 0 ? 100 - deliveredPct - failedPct : 0;

  const metrics = [
    {
      label: "Sent",
      value: stats.total_sent,
      icon: Send,
      tone: "brand" as const,
    },
    {
      label: "Delivered",
      value: stats.total_delivered,
      icon: CheckCircle2,
      tone: "sky" as const,
    },
    {
      label: "Failed",
      value: stats.total_failed,
      icon: XCircle,
      tone: "rose" as const,
    },
    {
      label: "Active Chats",
      value: stats.chats,
      icon: MessageSquare,
      tone: "ink" as const,
    },
  ];

  const toneStyles = {
    brand: "bg-brand-50 text-brand-700 ring-brand-100",
    sky: "bg-sky-50 text-sky-700 ring-sky-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    ink: "bg-surface-muted text-ink ring-surface-border",
  };

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-sm font-semibold text-ink mb-3">Engagement Statistics</h2>

      {total > 0 ? (
        <div className="mb-3">
          <div className="flex h-2 rounded-full overflow-hidden bg-surface-muted">
            {deliveredPct > 0 && (
              <div className="bg-sky-500 transition-all" style={{ width: `${deliveredPct}%` }} />
            )}
            {failedPct > 0 && (
              <div className="bg-rose-400 transition-all" style={{ width: `${failedPct}%` }} />
            )}
            {sentPct > 0 && (
              <div className="bg-brand-400 transition-all" style={{ width: `${sentPct}%` }} />
            )}
          </div>
          <div className="flex justify-between mt-1.5 text-[10px] text-ink-subtle">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-500" /> Delivered {deliveredPct}%
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-400" /> Failed {failedPct}%
            </span>
          </div>
        </div>
      ) : (
        <div className="mb-3 p-3 rounded-lg bg-surface-muted/60 border border-dashed border-surface-border text-center">
          <p className="text-[11px] text-ink-subtle">Send a campaign to see delivery breakdown</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 flex-1 content-start">
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <div
            key={label}
            className="flex items-center gap-2.5 p-2.5 rounded-lg bg-surface-muted/50 border border-surface-border/50"
          >
            <div className={clsx("p-1.5 rounded-md ring-1 shrink-0", toneStyles[tone])}>
              <Icon className="w-3.5 h-3.5" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-ink-subtle truncate">{label}</p>
              <p className="text-base font-semibold text-ink leading-tight">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2 pt-2 border-t border-surface-border/50 flex items-center justify-between">
        <span className="text-xs text-ink-muted">Total Messages</span>
        <span className="text-sm font-semibold text-ink">{stats.messages}</span>
      </div>
    </div>
  );
}
