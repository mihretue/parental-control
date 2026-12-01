const BASE = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`;
const TOKEN_KEY = 'pc-admin-token';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable: the session lasts until reload */
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join(', ') : (data?.message ?? `HTTP ${res.status}`);
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

export interface Stats {
  parents: number;
  families: number;
  premium: number;
  children: number;
  devices: number;
  activeDevices24h: number;
  alerts24h: number;
  blocklists: Record<string, number>;
}

export interface Family {
  id: string;
  name: string;
  timezone: string;
  plan: 'free' | 'premium';
  planExpiresAt: string | null;
  planSource: string | null;
  trialUsed: boolean;
  createdAt: string;
}

export const CATEGORIES = ['adult', 'gambling', 'drugs', 'violence'] as const;
export type Category = (typeof CATEGORIES)[number];
