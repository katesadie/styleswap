export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
export async function api<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: { 'x-closet': '1', 'content-type': 'application/json' } };
  if (body !== undefined) init.body = JSON.stringify(body);
  const r = await fetch('/api' + path, init).catch(() => { throw new ApiError('Can’t reach the server. Is it still running?', 0); });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(data?.error ?? 'Can’t reach the server. Is it still running?', r.status);
  return data as T;
}
