import axios from "axios";
import type {
  ApiKey,
  Campaign,
  CampaignProgress,
  Chat,
  Contact,
  DashboardStats,
  Message,
  User,
  WhatsAppConnection,
} from "../types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  register: (email: string, password: string, full_name?: string) =>
    api.post<User>("/api/v1/auth/register", { email, password, full_name }),
  login: (email: string, password: string) =>
    api.post<{ access_token: string }>("/api/v1/auth/login", { email, password }),
  me: () => api.get<User>("/api/v1/auth/me"),
  createApiKey: (name: string) =>
    api.post<ApiKey & { key: string }>("/api/v1/auth/api-keys", { name }),
  listApiKeys: () => api.get<ApiKey[]>("/api/v1/auth/api-keys"),
  revokeApiKey: (id: string) => api.delete(`/api/v1/auth/api-keys/${id}`),
};

export const whatsappApi = {
  gatewayStatus: () =>
    api.get<{ available: boolean; url: string; message: string }>(
      "/api/v1/whatsapp/gateway-status"
    ),
  connect: (name: string) =>
    api.post<WhatsAppConnection>("/api/v1/whatsapp/connect", { name }),
  listConnections: () => api.get<WhatsAppConnection[]>("/api/v1/whatsapp/connections"),
  getQR: (id: string) =>
    api.get<{ qr_code: string | null; status: string }>(`/api/v1/whatsapp/connections/${id}/qr`),
  getStatus: (id: string) =>
    api.get<WhatsAppConnection>(`/api/v1/whatsapp/connections/${id}/status`),
  disconnect: (id: string) =>
    api.post<WhatsAppConnection>(`/api/v1/whatsapp/connections/${id}/disconnect`),
  delete: (id: string) => api.delete(`/api/v1/whatsapp/connections/${id}`),
};

export const contactsApi = {
  list: () => api.get<Contact[]>("/api/v1/contacts"),
  create: (phone: string, name?: string) =>
    api.post<Contact>("/api/v1/contacts", { phone, name }),
  importFile: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api.post<{ imported: number; skipped: number; errors: string[] }>(
      "/api/v1/contacts/import/file",
      form,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
  },
  importPhones: (phones: string[]) =>
    api.post<{ imported: number; skipped: number; errors: string[] }>(
      "/api/v1/contacts/import/phones",
      { phones }
    ),
};

export const campaignsApi = {
  list: () => api.get<Campaign[]>("/api/v1/campaigns"),
  create: (data: {
    name: string;
    connection_id: string;
    message: string;
    phones?: string[];
    contact_ids?: string[];
  }) => api.post<Campaign>("/api/v1/campaigns", data),
  get: (id: string) => api.get<Campaign>(`/api/v1/campaigns/${id}`),
  progress: (id: string) => api.get<CampaignProgress>(`/api/v1/campaigns/${id}/progress`),
  start: (id: string) => api.post<Campaign>(`/api/v1/campaigns/${id}/start`),
};

export const chatsApi = {
  list: (connectionId?: string, campaignId?: string) =>
    api.get<Chat[]>("/api/v1/chats", {
      params: {
        ...(connectionId ? { connection_id: connectionId } : {}),
        ...(campaignId ? { campaign_id: campaignId } : {}),
      },
    }),
  get: (id: string) =>
    api.get<{
      id: string;
      chat_id: string;
      name: string | null;
      phone: string | null;
      is_group: boolean;
      messages: Message[];
    }>(`/api/v1/chats/${id}`),
  send: (id: string, text: string) =>
    api.post<Message>(`/api/v1/chats/${id}/messages`, { text }),
  sync: (connectionId: string) => api.post(`/api/v1/chats/sync/${connectionId}`),
  compose: (data: {
    connection_id: string;
    phone: string;
    text: string;
    contact_name?: string;
  }) =>
    api.post<{
      id: string;
      chat_id: string;
      name: string | null;
      phone: string | null;
      is_group: boolean;
      messages: Message[];
    }>("/api/v1/chats/compose", data),
};

export const statsApi = {
  dashboard: () => api.get<DashboardStats>("/api/v1/stats/dashboard"),
};

export default api;
