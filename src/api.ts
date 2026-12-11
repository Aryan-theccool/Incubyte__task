import type { Session } from './types';
const storageKey = 'encore-session';
export function readSession(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    return value?.token && value?.user ? value : null;
  } catch {
    return null;
  }
}
export function saveSession(session: Session | null) {
  if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
  else sessionStorage.removeItem(storageKey);
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = readSession()?.token;
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return undefined as T;
  const body = await response
    .json()
    .catch(() => ({ error: 'The server could not be reached. Please try again.' }));
  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith('/auth/login')) {
      saveSession(null);
      window.dispatchEvent(new Event('encore:session-expired'));
    }
    throw new Error(body.error || 'Request failed. Please try again.');
  }
  return body as T;
}
export const post = <T>(path: string, data?: unknown) =>
  api<T>(path, { method: 'POST', body: data === undefined ? undefined : JSON.stringify(data) });
