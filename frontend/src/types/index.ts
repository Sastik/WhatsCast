export interface User {
  id: string;
  email: string;
  full_name: string | null;
  is_active: boolean;
  created_at: string;
}

export interface WhatsAppConnection {
  id: string;
  name: string;
  phone_number: string | null;
  status: string;
  last_active_at: string | null;
  created_at: string;
}

export interface Contact {
  id: string;
  phone: string;
  name: string | null;
  tags: string[] | null;
  created_at: string;
}

export interface Campaign {
  id: string;
  name: string;
  message: string;
  status: string;
  connection_id: string;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  failed_count: number;
  pending_count: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface CampaignProgress {
  id: string;
  name: string;
  status: string;
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  pending: number;
  progress_percent: number;
}

export interface Chat {
  id: string;
  chat_id: string;
  name: string | null;
  phone: string | null;
  is_group: boolean;
  unread_count: number;
  last_message_at: string | null;
  last_message_preview: string | null;
}

export interface Message {
  id: string;
  wa_message_id: string;
  direction: string;
  body: string | null;
  message_type: string;
  status: string;
  timestamp: string;
}

export interface DashboardStats {
  connections: number;
  active_connections: number;
  contacts: number;
  campaigns: number;
  total_sent: number;
  total_delivered: number;
  total_failed: number;
  delivery_rate: number;
  chats: number;
  messages: number;
  recent_campaigns: Array<{
    id: string;
    name: string;
    status: string;
    sent: number;
    total: number;
  }>;
}

export interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  is_active: boolean;
  created_at: string;
  last_used_at: string | null;
}
