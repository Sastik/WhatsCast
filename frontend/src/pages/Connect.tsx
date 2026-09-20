import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle,
  Loader2,
  LogOut,
  Phone,
  QrCode,
  RefreshCw,
  Smartphone,
  Trash2,
  WifiOff,
} from "lucide-react";
import clsx from "clsx";
import EmptyState from "../components/EmptyState";
import Logo from "../components/Logo";
import { whatsappApi } from "../lib/api";
import type { WhatsAppConnection } from "../types";

const STATUS_META: Record<
  string,
  { label: string; badge: string; dot: string }
> = {
  ready: {
    label: "Connected",
    badge: "bg-brand-50 text-brand-700 border-brand-200",
    dot: "bg-brand-500",
  },
  qr_ready: {
    label: "Awaiting QR scan",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  initializing: {
    label: "Starting session",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-500 animate-pulse",
  },
  authenticating: {
    label: "Authenticating",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-500 animate-pulse",
  },
  disconnected: {
    label: "Disconnected",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-400",
  },
  failed: {
    label: "Failed",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
  },
  created: {
    label: "Not started",
    badge: "bg-surface-muted text-ink-muted border-surface-border",
    dot: "bg-ink-faint",
  },
};

function statusMeta(status: string) {
  return STATUS_META[status] ?? STATUS_META.created;
}

export default function Connect() {
  const [connections, setConnections] = useState<WhatsAppConnection[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeConnection, setActiveConnection] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");
  const [gatewayOk, setGatewayOk] = useState<boolean | null>(null);
  const [gatewayMessage, setGatewayMessage] = useState("");
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);

  const loadConnections = useCallback(async () => {
    const res = await whatsappApi.listConnections();
    setConnections(res.data);
  }, []);

  const checkGateway = useCallback(async () => {
    try {
      const res = await whatsappApi.gatewayStatus();
      setGatewayOk(res.data.available);
      setGatewayMessage(res.data.message);
    } catch {
      setGatewayOk(false);
      setGatewayMessage("Cannot reach backend API");
    }
  }, []);

  useEffect(() => {
    loadConnections();
    checkGateway();
    const interval = setInterval(checkGateway, 10000);
    return () => clearInterval(interval);
  }, [loadConnections, checkGateway]);

  useEffect(() => {
    if (!activeConnection) return;
    const poll = async () => {
      try {
        const qrRes = await whatsappApi.getQR(activeConnection);
        setQrCode(qrRes.data.qr_code);
        setStatus(qrRes.data.status);
        if (qrRes.data.status === "ready") loadConnections();
      } catch {
        const statusRes = await whatsappApi.getStatus(activeConnection);
        setStatus(statusRes.data.status);
        if (statusRes.data.status === "ready") {
          setQrCode(null);
          loadConnections();
        }
      }
    };
    poll();
    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, [activeConnection, loadConnections]);

  const handleConnect = async () => {
    if (!name.trim()) return;
    setError("");
    setLoading(true);
    try {
      const res = await whatsappApi.connect(name.trim());
      setActiveConnection(res.data.id);
      setName("");
      await loadConnections();
      checkGateway();
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to connect. Is OpenWA running?";
      setError(typeof detail === "string" ? detail : "Failed to connect WhatsApp");
      checkGateway();
    } finally {
      setLoading(false);
    }
  };

  const handleShowQR = (id: string) => {
    setActiveConnection(id);
    setQrCode(null);
    setStatus("");
  };

  const handleDisconnect = async (conn: WhatsAppConnection) => {
    if (!window.confirm(`Disconnect "${conn.name}" from WhatsApp? You can scan QR again later.`)) {
      return;
    }
    setActionId(conn.id);
    try {
      await whatsappApi.disconnect(conn.id);
      if (activeConnection === conn.id) {
        setActiveConnection(null);
        setQrCode(null);
      }
      await loadConnections();
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (conn: WhatsAppConnection) => {
    if (
      !window.confirm(
        `Delete "${conn.name}" permanently? This removes the connection and cannot be undone.`
      )
    ) {
      return;
    }
    setActionId(conn.id);
    try {
      await whatsappApi.delete(conn.id);
      if (activeConnection === conn.id) {
        setActiveConnection(null);
        setQrCode(null);
      }
      await loadConnections();
    } finally {
      setActionId(null);
    }
  };

  const activeConn = connections.find((c) => c.id === activeConnection);

  return (
    <div className="page-shell max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <h1 className="page-title">Connect WhatsApp</h1>
          <p className="page-subtitle">Link your number, manage sessions, and scan QR codes</p>
        </div>
        <Logo size="sm" />
      </div>

      {gatewayOk === false && (
        <div className="mb-3 glass-card-solid p-3 border-amber-200/60 bg-amber-50/50 flex gap-2">
          <WifiOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium text-amber-900">WhatsApp engine is offline</p>
            <p className="text-[11px] text-amber-800/80 mt-0.5">{gatewayMessage}</p>
            <code className="block mt-1.5 bg-white/80 px-2 py-1 rounded text-[10px] text-ink-muted font-mono">
              docker compose -f docker-compose.dev.yml up -d
            </code>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-3 glass-card-solid p-3 border-rose-200/60 bg-rose-50/50 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* New connection — full width strip */}
      <div className="glass-card-solid p-4 mb-3">
        <h2 className="text-sm font-semibold text-ink mb-2">New Connection</h2>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Connection name (e.g. Business Line)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleConnect()}
            className="input-field flex-1"
          />
          <button
            onClick={handleConnect}
            disabled={loading || !name.trim()}
            className="btn-primary shrink-0 sm:w-auto w-full"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
            Create &amp; Show QR
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 items-stretch">
        {/* QR panel */}
        <div className="lg:col-span-2 glass-card-solid p-4 flex flex-col min-h-[320px]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink">QR Scanner</h2>
            {activeConn && (
              <span className="text-[11px] text-ink-subtle truncate max-w-[140px]">{activeConn.name}</span>
            )}
          </div>

          <div className="flex-1 flex flex-col items-center justify-center rounded-lg border border-surface-border bg-surface-muted/30 p-4">
            {!activeConnection ? (
              <div className="text-center max-w-[220px]">
                <div className="w-14 h-14 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center mx-auto mb-3">
                  <QrCode className="w-7 h-7 text-brand-600" />
                </div>
                <p className="text-sm font-medium text-ink mb-1">No session selected</p>
                <p className="text-[11px] text-ink-subtle leading-relaxed">
                  Create a connection above, or pick <strong>Show QR</strong> on an existing one.
                </p>
                <ol className="mt-4 text-left text-[11px] text-ink-muted space-y-1.5">
                  <li className="flex gap-2">
                    <span className="w-4 h-4 rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
                    Enter a name and create
                  </li>
                  <li className="flex gap-2">
                    <span className="w-4 h-4 rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
                    Scan QR in WhatsApp → Linked Devices
                  </li>
                  <li className="flex gap-2">
                    <span className="w-4 h-4 rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold flex items-center justify-center shrink-0">3</span>
                    Status turns Connected when done
                  </li>
                </ol>
              </div>
            ) : status === "ready" ? (
              <div className="text-center animate-fade-up">
                <CheckCircle className="w-12 h-12 text-brand-500 mx-auto mb-2" />
                <h3 className="text-sm font-semibold text-brand-700">WhatsApp Connected</h3>
                <p className="text-xs text-ink-subtle mt-1">
                  {activeConn?.phone_number || "Ready to send campaigns"}
                </p>
              </div>
            ) : qrCode ? (
              <>
                <p className="text-[11px] text-ink-subtle mb-3 text-center">
                  WhatsApp → Settings → Linked Devices → Link a device
                </p>
                <img
                  src={qrCode}
                  alt="WhatsApp QR Code"
                  className="w-44 h-44 sm:w-48 sm:h-48 rounded-lg shadow-soft bg-white p-1"
                />
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-subtle">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  {statusMeta(status).label}…
                </div>
              </>
            ) : (
              <div className="text-center">
                <Loader2 className="w-8 h-8 text-brand-500 animate-spin mx-auto mb-2" />
                <p className="text-xs text-ink-subtle">Generating QR code…</p>
              </div>
            )}
          </div>
        </div>

        {/* Connections list */}
        <div className="lg:col-span-3 glass-card-solid p-4 flex flex-col min-h-[320px]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink">Your Connections</h2>
            <span className="text-[11px] text-ink-subtle">{connections.length} total</span>
          </div>

          {connections.length === 0 ? (
            <div className="flex-1 flex items-center justify-center">
              <EmptyState
                icon={Smartphone}
                title="No connections yet"
                description="Create your first connection to link a WhatsApp number."
                compact
              />
            </div>
          ) : (
            <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
              {connections.map((conn) => {
                const meta = statusMeta(conn.status);
                const isSelected = activeConnection === conn.id;
                const isBusy = actionId === conn.id;
                const canShowQR = conn.status !== "ready";
                const canDisconnect = conn.status === "ready";

                return (
                  <div
                    key={conn.id}
                    className={clsx(
                      "rounded-lg border p-3 transition-colors",
                      isSelected
                        ? "border-brand-300 bg-brand-50/40 ring-1 ring-brand-200"
                        : "border-surface-border/60 bg-surface-muted/30 hover:bg-surface-muted/50"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#25D366]/20 to-brand-100 flex items-center justify-center shrink-0">
                        <Smartphone className="w-4 h-4 text-brand-700" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-sm text-ink truncate">{conn.name}</p>
                          <span
                            className={clsx(
                              "inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full border",
                              meta.badge
                            )}
                          >
                            <span className={clsx("w-1.5 h-1.5 rounded-full", meta.dot)} />
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-ink-subtle mt-0.5">
                          {conn.status === "ready"
                            ? conn.phone_number
                              ? `+${conn.phone_number.replace(/^\+/, "")}`
                              : "Connected — loading number…"
                            : conn.phone_number
                              ? `+${conn.phone_number.replace(/^\+/, "")}`
                              : "Scan QR to link phone"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-surface-border/50 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] text-ink-faint uppercase tracking-wide mr-auto">
                        Actions
                      </span>

                      {canShowQR && (
                        <button
                          type="button"
                          onClick={() => handleShowQR(conn.id)}
                          disabled={isBusy}
                          className={clsx(
                            "inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors",
                            isSelected
                              ? "bg-brand-600 text-white border-brand-600"
                              : "bg-white text-brand-700 border-brand-200 hover:bg-brand-50"
                          )}
                        >
                          <QrCode className="w-3 h-3" />
                          Show QR
                        </button>
                      )}

                      {canDisconnect && (
                        <button
                          type="button"
                          onClick={() => handleDisconnect(conn)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <LogOut className="w-3 h-3" />
                          )}
                          Disconnect
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(conn)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Trash2 className="w-3 h-3" />
                        )}
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-3 pt-2 border-t border-surface-border/40 text-[10px] text-ink-faint leading-relaxed">
            <strong>Disconnect</strong> logs out WhatsApp but keeps the connection.{" "}
            <strong>Delete</strong> removes it permanently.
          </p>
        </div>
      </div>
    </div>
  );
}
