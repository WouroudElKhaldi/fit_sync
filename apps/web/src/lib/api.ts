export const API_URL: string =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

/** Our own photos have no server in their address. */
export const mediaUrl = (url: string) => (url.startsWith('/') ? API_URL + url : url);

export const TOKEN_KEY = 'fitsync_token';
export const USER_KEY = 'fitsync_user';
/** Fired when the server no longer accepts our token, so the app can go back to the sign-in page. */
export const SIGNED_OUT = 'fitsync:signed-out';

/** fetch() to our API, signed in. Pages read the response themselves. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 401 && token) window.dispatchEvent(new Event(SIGNED_OUT));
  return response;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly email?: string;

  constructor(message: string, status: number, code?: string, email?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.email = email;
  }
}

/** Like apiFetch, but gives the data back and throws an ApiError with a message we can show. */
export async function api<T = unknown>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await apiFetch(path, { method, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) }).catch(() => {
    throw new ApiError('The server cannot be reached. Check your connection.', 0);
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.message ?? 'Something went wrong', response.status, data?.code, data?.email);
  }
  return data as T;
}

export function upload<T>(path: string, file: File): Promise<T> {
  const form = new FormData();
  form.append('file', file);
  return api<T>('POST', path, form);
}
