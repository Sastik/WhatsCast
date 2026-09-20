import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { Megaphone, MessageSquare, Phone, Send, Users } from "lucide-react";
import EngagementStats from "../components/EngagementStats";
import EmptyState from "../components/EmptyState";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import { statsApi } from "../lib/api";
import type { DashboardStats } from "../types";

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    statsApi.dashboard().then((res) => setStats(res.data));
  }, []);

  if (!stats) {
    return (
      <div className="page-shell flex justify-center items-center min-h-[50vh]">
        <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="page-shell">
      <PageHeader
        title="Dashboard"
        subtitle="Overview of your WhatsApp campaigns and engagement"
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard title="Active Connections" value={stats.active_connections} icon={Phone} color="brand" />
        <StatCard title="Total Contacts" value={stats.contacts} icon={Users} color="blue" />
        <StatCard title="Messages Sent" value={stats.total_sent} icon={Send} color="violet" />
        <StatCard title="Delivery Rate" value={`${stats.delivery_rate}%`} icon={Megaphone} color="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
        <div className="glass-card-solid p-4 min-h-[260px] flex flex-col">
          <EngagementStats stats={stats} />
        </div>

        <div className="glass-card-solid p-4 min-h-[260px] flex flex-col flex-1">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-sm font-semibold text-ink">Recent Campaigns</h2>
            <Link to="/campaigns" className="text-[11px] font-medium text-brand-600 hover:text-brand-700">
              View all →
            </Link>
          </div>
          {stats.recent_campaigns.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No campaigns yet"
              description="Create your first campaign to start reaching your contacts."
              action={
                <Link to="/campaigns" className="btn-primary text-xs !py-2">
                  Create Campaign
                </Link>
              }
              compact
            />
          ) : (
            <div className="space-y-1.5">
              {stats.recent_campaigns.map((c) => (
                <div
                  key={c.id}
                  className="flex justify-between items-center p-2.5 bg-surface-muted/60 rounded-lg border border-surface-border/50"
                >
                  <div>
                    <p className="font-medium text-xs text-ink">{c.name}</p>
                    <p className="text-[10px] text-ink-subtle mt-0.5">
                      {c.sent}/{c.total} sent
                    </p>
                  </div>
                  <span
                    className={clsx(
                      "text-[10px] font-medium px-2 py-0.5 rounded-full capitalize",
                      c.status === "completed" && "bg-brand-50 text-brand-700",
                      c.status === "running" && "bg-sky-50 text-sky-700",
                      c.status !== "completed" && c.status !== "running" && "bg-surface-muted text-ink-muted"
                    )}
                  >
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {stats.active_connections === 0 && (
        <div className="mt-4 glass-card p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-brand-100">
          <div>
            <h3 className="text-sm font-semibold text-ink">Connect your WhatsApp</h3>
            <p className="text-xs text-ink-subtle mt-0.5 max-w-md">
              Scan a QR code to link your account and start sending campaigns.
            </p>
          </div>
          <Link to="/connect" className="btn-primary shrink-0 text-sm !py-2">
            <MessageSquare className="w-3.5 h-3.5" />
            Connect Now
          </Link>
        </div>
      )}
    </div>
  );
}
