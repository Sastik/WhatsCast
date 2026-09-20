import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, MessageSquare, Plus, RefreshCw, Send, X } from "lucide-react";
import clsx from "clsx";
import EmptyState from "../components/EmptyState";
import MessageTicks from "../components/MessageTicks";
import { campaignsApi, chatsApi, contactsApi, whatsappApi } from "../lib/api";
import type { Campaign, Chat, Contact, Message, WhatsAppConnection } from "../types";

function formatMessageTime(ts: string) {
  const d = new Date(ts);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" }) +
    " " +
    d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatListTime(ts: string) {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function Chats() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [connections, setConnections] = useState<WhatsAppConnection[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatInfo, setChatInfo] = useState<Chat | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [connectionFilter, setConnectionFilter] = useState("");
  const [campaignFilter, setCampaignFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [composePhone, setComposePhone] = useState("");
  const [composeText, setComposeText] = useState("");
  const [composeConnection, setComposeConnection] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const readyConnections = connections.filter((c) => c.status === "ready");

  const loadChats = useCallback(async () => {
    const res = await chatsApi.list(
      connectionFilter || undefined,
      campaignFilter || undefined
    );
    setChats(res.data);
  }, [connectionFilter, campaignFilter]);

  useEffect(() => {
    Promise.all([
      whatsappApi.listConnections(),
      campaignsApi.list(),
      contactsApi.list(),
    ]).then(([connRes, campRes, contactRes]) => {
      setConnections(connRes.data);
      setCampaigns(campRes.data);
      setContacts(contactRes.data);
      const ready = connRes.data.find((c) => c.status === "ready");
      if (ready) setComposeConnection(ready.id);
    });
  }, []);

  useEffect(() => {
    setSelectedChat(null);
    setChatInfo(null);
    setMessages([]);
    loadChats();
    const interval = setInterval(loadChats, 5000);
    return () => clearInterval(interval);
  }, [loadChats]);

  useEffect(() => {
    if (!selectedChat) return;
    const loadMessages = async () => {
      const res = await chatsApi.get(selectedChat);
      setMessages(res.data.messages);
      setChatInfo({
        id: res.data.id,
        chat_id: res.data.chat_id,
        name: res.data.name,
        phone: res.data.phone,
        is_group: res.data.is_group,
        unread_count: 0,
        last_message_at: null,
        last_message_preview: null,
      });
    };
    loadMessages();
    const interval = setInterval(loadMessages, 3000);
    return () => clearInterval(interval);
  }, [selectedChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChat || !newMessage.trim()) return;
    setLoading(true);
    try {
      await chatsApi.send(selectedChat, newMessage.trim());
      setNewMessage("");
      const res = await chatsApi.get(selectedChat);
      setMessages(res.data.messages);
      loadChats();
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    const targetId =
      connectionFilter || readyConnections[0]?.id;
    if (!targetId) return;
    setSyncing(true);
    try {
      await chatsApi.sync(targetId);
      await loadChats();
    } finally {
      setSyncing(false);
    }
  };

  const handleCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeConnection || !composePhone.trim() || !composeText.trim()) return;
    setLoading(true);
    try {
      const contact = contacts.find((c) => c.phone === composePhone);
      const res = await chatsApi.compose({
        connection_id: composeConnection,
        phone: composePhone,
        text: composeText.trim(),
        contact_name: contact?.name || undefined,
      });
      setShowCompose(false);
      setComposePhone("");
      setComposeText("");
      setSelectedChat(res.data.id);
      setMessages(res.data.messages);
      setChatInfo({
        id: res.data.id,
        chat_id: res.data.chat_id,
        name: res.data.name,
        phone: res.data.phone,
        is_group: res.data.is_group,
        unread_count: 0,
        last_message_at: null,
        last_message_preview: null,
      });
      loadChats();
    } catch {
      alert("Failed to send message. Is WhatsApp connected?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col p-2 gap-2 animate-fade-up">
      <div className="px-1 py-1 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="page-title">Chats</h1>
            <p className="page-subtitle">WhatsApp conversations</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={connectionFilter}
              onChange={(e) => setConnectionFilter(e.target.value)}
              className="input-field !w-auto !py-1.5 text-xs min-w-[130px]"
            >
              <option value="">All connections</option>
              {connections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={campaignFilter}
              onChange={(e) => setCampaignFilter(e.target.value)}
              className="input-field !w-auto !py-1.5 text-xs min-w-[130px]"
            >
              <option value="">All campaigns</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowCompose(true)}
              className="btn-secondary !py-1.5 text-xs"
              disabled={readyConnections.length === 0}
            >
              <Plus className="w-3.5 h-3.5" /> New
            </button>
            <button
              onClick={handleSync}
              disabled={syncing || readyConnections.length === 0}
              className="btn-secondary !py-1.5 text-xs"
            >
              <RefreshCw className={clsx("w-3.5 h-3.5", syncing && "animate-spin")} /> Sync
            </button>
          </div>
        </div>
      </div>

      {showCompose && (
        <div className="glass-card-solid p-4 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-ink">New message</h2>
            <button type="button" onClick={() => setShowCompose(false)} className="text-ink-subtle hover:text-ink">
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleCompose} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={composeConnection}
              onChange={(e) => setComposeConnection(e.target.value)}
              className="input-field text-xs"
              required
            >
              {readyConnections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value=""
              onChange={(e) => e.target.value && setComposePhone(e.target.value)}
              className="input-field text-xs"
            >
              <option value="">Pick from contacts…</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.phone}>
                  {c.name ? `${c.name} (${c.phone})` : c.phone}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Phone: 919876543210"
              value={composePhone}
              onChange={(e) => setComposePhone(e.target.value)}
              className="input-field text-xs font-mono"
              required
            />
            <div className="flex gap-2 sm:col-span-3">
              <input
                type="text"
                placeholder="Type your message…"
                value={composeText}
                onChange={(e) => setComposeText(e.target.value)}
                className="input-field text-xs flex-1"
                required
              />
              <button type="submit" disabled={loading} className="btn-primary text-xs shrink-0">
                <Send className="w-3.5 h-3.5" /> Send
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="flex flex-1 min-h-0 overflow-hidden rounded-xl border border-surface-border/60 shadow-card bg-white/80">
        <div className="w-72 lg:w-80 border-r border-surface-border/60 bg-white overflow-y-auto shrink-0">
          {chats.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No conversations yet"
              description="Send a campaign, click Sync, or use New to message a contact."
              compact
            />
          ) : (
            chats.map((chat) => (
              <button
                key={chat.id}
                type="button"
                onClick={() => setSelectedChat(chat.id)}
                className={clsx(
                  "w-full text-left p-3 border-b border-surface-border/40 hover:bg-surface-muted/50 transition-colors",
                  selectedChat === chat.id && "bg-brand-50/50 border-l-[3px] border-l-brand-500"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-100 to-brand-200 flex items-center justify-center text-brand-700 font-semibold text-xs shrink-0">
                    {(chat.name || chat.phone || "?")[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center gap-1">
                      <p className="font-medium text-xs text-ink truncate">
                        {chat.name || chat.phone || chat.chat_id}
                      </p>
                      {chat.last_message_at && (
                        <span className="text-[10px] text-ink-faint shrink-0">
                          {formatListTime(chat.last_message_at)}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-ink-subtle truncate mt-0.5">
                      {chat.last_message_preview || "No messages"}
                    </p>
                  </div>
                  {chat.unread_count > 0 && (
                    <span className="bg-brand-500 text-white text-[10px] font-medium min-w-[16px] h-4 rounded-full flex items-center justify-center px-1">
                      {chat.unread_count}
                    </span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          {selectedChat && chatInfo ? (
            <>
              <div className="bg-whatsapp-header text-white px-4 py-2.5 flex items-center gap-2.5 shrink-0">
                <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center font-semibold text-xs">
                  {(chatInfo.name || chatInfo.phone || "?")[0].toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-sm">
                    {chatInfo.name || chatInfo.phone || chatInfo.chat_id}
                  </p>
                  {chatInfo.phone && (
                    <p className="text-[10px] text-white/70">{chatInfo.phone}</p>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1.5 wa-wallpaper">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={clsx(
                      "flex animate-fade-up",
                      msg.direction === "outbound" ? "justify-end" : "justify-start"
                    )}
                  >
                    <div
                      className={clsx(
                        "max-w-[85%] sm:max-w-md px-2.5 py-1.5 text-sm shadow-sm",
                        msg.direction === "outbound" ? "wa-bubble-out" : "wa-bubble-in"
                      )}
                    >
                      <p className="text-ink leading-relaxed whitespace-pre-wrap break-words">{msg.body}</p>
                      <div className="flex items-center justify-end gap-1 mt-0.5">
                        <span className="text-[10px] text-ink-faint">{formatMessageTime(msg.timestamp)}</span>
                        {msg.direction === "outbound" && <MessageTicks status={msg.status} />}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="bg-[#f0f2f5] px-3 py-2 flex gap-2 shrink-0 border-t border-surface-border/30"
              >
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message"
                  className="flex-1 px-3 py-2 rounded-full bg-white border border-surface-border/50 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                <button
                  type="submit"
                  disabled={loading || !newMessage.trim()}
                  className="bg-brand-600 text-white p-2 rounded-full hover:bg-brand-700 disabled:opacity-40 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 wa-wallpaper flex items-center justify-center">
              <EmptyState
                icon={MessageCircle}
                title="Select a conversation"
                description="Pick a chat from the list, or use New to message a contact directly."
                compact
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
