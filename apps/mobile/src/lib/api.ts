import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** During development the API runs on the computer that serves this app, so it has the same address. */
function developmentUrl(): string {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:3000`;
  return Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
}
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? developmentUrl();

const TOKEN_KEY = 'fitsync_token';
const TIMEOUT = 15_000;
let token: string | null = null;
let onSignedOut: () => void = () => {};

export const getToken = () => token;
export async function loadToken() {
  token = await AsyncStorage.getItem(TOKEN_KEY);
  return token;
}
export async function saveToken(next: string | null) {
  token = next;
  if (next) await AsyncStorage.setItem(TOKEN_KEY, next);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}
/** Called when the server no longer accepts our token. */
export const whenSignedOut = (callback: () => void) => {
  onSignedOut = callback;
};

let onReach: (reached: boolean) => void = () => {};
/** Called after every request: did the server answer? */
export const whenReached = (callback: (reached: boolean) => void) => {
  onReach = callback;
};
/** Our own photos have no server in their address. */
export const mediaUrl = (url: string) => (url.startsWith('/') ? API_URL + url : url);

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** What the phone knows about a chosen photo or file. In a browser it is a real file. */
export interface LocalFile { uri: string; name: string; type?: string; file?: Blob }
/** Sends one file. It may take longer than a normal question. */
export async function upload<T>(path: string, { uri, name, type, file }: LocalFile): Promise<T> {
  const form = new FormData();
  if (Platform.OS === 'web') form.append('file', file ?? (await (await fetch(uri)).blob()), name);
  else form.append('file', { uri, name, type: type ?? 'application/octet-stream' } as unknown as Blob);
  return api<T>('POST', path, form);
}

export async function api<T = unknown>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const used = token;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), body instanceof FormData ? 120_000 : TIMEOUT);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal: stop.signal,
      headers: { ...(body !== undefined && !(body instanceof FormData) && { 'Content-Type': 'application/json' }), ...(used && { Authorization: `Bearer ${used}` }) },
      body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch {
    onReach(false);
    throw new ApiError('The server cannot be reached. Check your connection.', 0);
  } finally {
    clearTimeout(timer);
  }
  onReach(true);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && used) onSignedOut();
    throw new ApiError(data?.message ?? 'Something went wrong', response.status, data?.code);
  }
  return data as T;
}
