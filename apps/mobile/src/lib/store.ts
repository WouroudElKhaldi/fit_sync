import AsyncStorage from '@react-native-async-storage/async-storage';

/** JSON on the phone. Android refuses rows above 2 MB, so big values are cut into pieces. */
const PIECE = 400_000;
const CACHE = 'cache:';

export async function readJson<T>(key: string): Promise<T | null> {
  try {
    const head = await AsyncStorage.getItem(key);
    if (!head) return null;
    if (!head.startsWith('#')) return JSON.parse(head) as T;
    const keys = Array.from({ length: Number(head.slice(1)) }, (_, i) => `${key}#${i}`);
    const pieces: string[] = [];
    for (const piece of keys) pieces.push((await AsyncStorage.getItem(piece)) ?? '');
    return JSON.parse(pieces.join('')) as T;
  } catch {
    return null; // Broken or half written: the same as not there.
  }
}

export async function writeJson(key: string, value: unknown) {
  const text = JSON.stringify(value);
  if (text.length <= PIECE) return AsyncStorage.setItem(key, text);
  const count = Math.ceil(text.length / PIECE);
  for (let i = 0; i < count; i++) await AsyncStorage.setItem(`${key}#${i}`, text.slice(i * PIECE, (i + 1) * PIECE));
  // Last, so a half written value is never used.
  await AsyncStorage.setItem(key, `#${count}`);
}

export const readCache = <T>(path: string) => readJson<T>(CACHE + path);
export const writeCache = (path: string, value: unknown) => writeJson(CACHE + path, value).catch(() => undefined);

/** Everything the server sent, because the next person on this phone must not see it. */
export async function clearCache() {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(CACHE));
  for (const key of keys) await AsyncStorage.removeItem(key);
}

/** Good enough for names of rows: random, and in the form the database wants. */
export const newId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const n = Math.floor(Math.random() * 16);
    return (c === 'x' ? n : (n & 3) | 8).toString(16);
  });
