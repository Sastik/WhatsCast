import { useEffect, useState } from "react";
import clsx from "clsx";
import { Loader2, Megaphone, Play, RefreshCw } from "lucide-react";
import EmptyState from "../components/EmptyState";
import PageHeader from "../components/PageHeader";
import { campaignsApi, contactsApi, whatsappApi } from "../lib/api";
import type { Campaign, CampaignProgress, Contact, WhatsAppConnection } from "../types";

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [connections, setConnections] = useState<WhatsAppConnection[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [connectionId, setConnectionId] = useState("");
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [pastePhones, setPastePhones] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeProgress, setActiveProgress] = useState<CampaignProgress | null>(null);

  const loadData = async () => {
    const [cRes, connRes, contactRes] = await Promise.all([
      campaignsApi.list(),
      whatsappApi.listConnections(),
      contactsApi.list(),
    ]);
    setCampaigns(cRes.data);
    setConnections(connRes.data.filter((c) => c.status === "ready"));
    setContacts(contactRes.data);
    if (connRes.data.length > 0 && !connectionId) {
      const ready = connRes.data.find((c) => c.status === "ready");
      if (ready) setConnectionId(ready.id);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const running = campaigns.find((c) => c.status === "running");
    if (!running) {
      setActiveProgress(null);
      return;
    }
    const poll = async () => {
      const res = await campaignsApi.progress(running.id);
      setActiveProgress(res.data);
      if (res.data.status === "completed") loadData();
    };
    poll();
    const interval = setInterval(poll, 2000);
    return () => clearInterval(interval);
  }, [campaigns]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !message || !connectionId) return;

    const phones = pastePhones.split(/[\n,;]+/).map((p) => p.trim()).filter(Boolean);
    if (selectedContacts.length === 0 && phones.length === 0) {
      alert("Select contacts or paste phone numbers");
      return;
    }

    setLoading(true);
    try {
      const campaign = await campaignsApi.create({
        name,
        connection_id: connectionId,
        message,
        contact_ids: selectedContacts.length > 0 ? selectedContacts : undefined,
        phones: phones.length > 0 ? phones : undefined,
      });
      await campaignsApi.start(campaign.data.id);
      setName("");
      setMessage("");
      setPastePhones("");
      setSelectedContacts([]);
      loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to create campaign";
      alert(typeof msg === "string" ? msg : "Failed to create campaign");
    } finally {
      setLoading(false);
    }
  };

  const toggleContact = (id: string) => {
    setSelectedContacts((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="page-shell">
      <PageHeader title="Campaigns" subtitle="Create and send bulk WhatsApp messages" />

      {activeProgress && (
        <div className="glass-card-solid p-4 mb-3 border-brand-100">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-ink">{activeProgress.name}</h3>
            <span className="text-xs font-medium text-sky-600 flex items-center gap-1.5 bg-sky-50 px-2.5 py-1 rounded-full">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Running
            </span>
          </div>
          <div className="w-full bg-surface-muted rounded-full h-1.5 mb-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-brand-500 to-brand-600 h-2 rounded-full transition-all duration-500"
              style={{ width: `${activeProgress.progress_percent}%` }}
            />
          </div>
          <div className="grid grid-cols-5 gap-3 text-center">
            {[
              { label: "Total", value: activeProgress.total, color: "text-ink" },
              { label: "Sent", value: activeProgress.sent, color: "text-brand-600" },
              { label: "Delivered", value: activeProgress.delivered, color: "text-sky-600" },
              { label: "Failed", value: activeProgress.failed, color: "text-rose-600" },
              { label: "Pending", value: activeProgress.pending, color: "text-ink-subtle" },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-[10px] text-ink-subtle uppercase tracking-wide">{s.label}</p>
                <p className={clsx("text-sm font-semibold mt-0.5", s.color)}>{s.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <form onSubmit={handleCreate} className="glass-card-solid p-4 space-y-3">
          <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-brand-600" /> New Campaign
          </h2>

          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1.5">Campaign Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Diwali Promotion" className="input-field" required />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1.5">WhatsApp Connection</label>
            <select value={connectionId} onChange={(e) => setConnectionId(e.target.value)} className="input-field" required>
              <option value="">Select connection</option>
              {connections.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.phone_number})</option>
              ))}
            </select>
            {connections.length === 0 && (
              <p className="text-xs text-rose-600 mt-1.5">No active WhatsApp connection. Connect first.</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1.5">
              Message (use {"{{name}}"} for personalization)
            </label>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} placeholder="Hi {{name}}, your appointment is tomorrow." className="input-field" required />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1.5">Or paste phone numbers</label>
            <textarea value={pastePhones} onChange={(e) => setPastePhones(e.target.value)} rows={3} placeholder="919876543210" className="input-field font-mono !text-xs" />
          </div>

          {contacts.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-2">
                Select contacts ({selectedContacts.length} selected)
              </label>
              <div className="max-h-36 overflow-y-auto border border-surface-border rounded-xl">
                {contacts.map((c) => (
                  <label key={c.id} className="flex items-center gap-3 px-4 py-2 hover:bg-surface-muted/50 cursor-pointer text-sm">
                    <input type="checkbox" checked={selectedContacts.includes(c.id)} onChange={() => toggleContact(c.id)} className="rounded text-brand-600 focus:ring-brand-500" />
                    <span className="text-ink-muted">{c.name || c.phone}</span>
                    <span className="text-xs text-ink-faint font-mono ml-auto">{c.phone}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <button type="submit" disabled={loading || connections.length === 0} className="btn-primary w-full">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Create & Send Campaign
          </button>
        </form>

        <div className="glass-card-solid p-4">
          <h2 className="text-sm font-semibold text-ink mb-3">Campaign History</h2>
          {campaigns.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No campaigns yet"
              description="Create your first campaign to send bulk WhatsApp messages to your contacts."
              compact
            />
          ) : (
            <div className="space-y-2">
              {campaigns.map((c) => (
                <div key={c.id} className="p-2.5 bg-surface-muted/40 rounded-lg border border-surface-border/50">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-medium text-sm text-ink">{c.name}</p>
                      <p className="text-[11px] text-ink-subtle mt-0.5">{new Date(c.created_at).toLocaleString()}</p>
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
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { l: "Sent", v: c.sent_count, c: "text-ink" },
                      { l: "Delivered", v: c.delivered_count, c: "text-sky-600" },
                      { l: "Failed", v: c.failed_count, c: "text-rose-600" },
                      { l: "Total", v: c.total_recipients, c: "text-ink-muted" },
                    ].map((x) => (
                      <div key={x.l}>
                        <p className="text-[10px] text-ink-faint">{x.l}</p>
                        <p className={clsx("text-xs font-semibold", x.c)}>{x.v}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
