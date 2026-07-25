const API_BASE = import.meta.env.VITE_API_URL ?? '';

export interface User {
  id: string;
  email: string;
  name: string;
  company_name: string;
  avatar_url: string | null;
  created_at?: string;
}

interface AuthResponse {
  message: string;
  user: User;
  token: string;
}

interface ApiError {
  error: string;
}

export type Temperature = 'cold' | 'warm' | 'hot';

export interface Classification {
  temperature: Temperature;
  confidence: number;
  reasoning: string;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string;
  chat_history: string[];
  raw_data: Record<string, unknown>;
  source: 'manual' | 'csv' | 'api';
  created_at: string;
  updated_at: string;
  latest_classification: Classification | null;
}

export interface LeadInput {
  name: string;
  email: string;
  phone?: string;
  company: string;
  chat_history?: string[];
}

interface BulkLeadsResponse {
  message: string;
  leads: Lead[];
  skipped: { row: number; errors: string[] }[];
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await response.json()) as T & ApiError;

  if (!response.ok) {
    throw new Error(data.error || 'Error en la solicitud');
  }

  return data;
}

export const authApi = {
  register(payload: {
    email: string;
    password: string;
    name: string;
    company_name: string;
  }) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ message: string }>('/auth/logout', {
      method: 'POST',
    });
  },

  me() {
    return request<{ user: User }>('/auth/me');
  },
};

export const leadsApi = {
  list(params?: { company?: string; source?: string }) {
    const query = new URLSearchParams();
    if (params?.company) query.set('company', params.company);
    if (params?.source) query.set('source', params.source);
    const queryString = query.toString();
    return request<{ leads: Lead[] }>(`/leads${queryString ? `?${queryString}` : ''}`);
  },

  create(payload: LeadInput) {
    return request<{ lead: Lead }>('/leads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  bulkUpload(csv: string) {
    return request<BulkLeadsResponse>('/leads/bulk', {
      method: 'POST',
      body: JSON.stringify({ csv }),
    });
  },

  update(id: string, payload: LeadInput) {
    return request<{ lead: Lead }>(`/leads/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string) {
    return request<{ message: string }>(`/leads/${id}`, {
      method: 'DELETE',
    });
  },

  classify(leadId: string) {
    return request<{ classification: Classification & { id: string; lead_id: string; created_at: string } }>(
      '/classify/single',
      {
        method: 'POST',
        body: JSON.stringify({ lead_id: leadId }),
      },
    );
  },
};

export const TOKEN_KEY = 'cogniflow_token';

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
