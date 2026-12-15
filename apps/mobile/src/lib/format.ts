const DAY = 86_400_000;

export const startOfDay = (value: string | number | Date) => new Date(value).setHours(0, 0, 0, 0);
export const sameDay = (a: string | Date, b: string | Date) => startOfDay(a) === startOfDay(b);

/** "Today", "Tomorrow", "Yesterday", or "Wed 16 Dec" */
export function day(value: string | Date): string {
  const days = Math.round((startOfDay(value) - startOfDay(new Date())) / DAY);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return new Date(value).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}
/** The same inside a sentence: "trained today", "trained Sun, Dec 13" */
export const dayInText = (value: string | Date) => day(value).replace(/^(Today|Tomorrow|Yesterday)$/, (word) => word.toLowerCase());
export const time = (value: string | Date) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
export const weight = (kg: number) => (kg >= 1000 ? `${Math.round(kg / 100) / 10} t` : `${Math.round(kg * 10) / 10} kg`);
export const minutesBetween = (from: string, to: string) => Math.max(1, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60_000));
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export interface Week { label: string; volume: number }
/** The last weeks, counted back from now. */
export function perWeek(points: { date: string; volume: number }[], weeks = 5): Week[] {
  const now = Date.now();
  return Array.from({ length: weeks }, (_, i) => {
    const end = now - (weeks - 1 - i) * 7 * DAY;
    const volume = points.filter((p) => new Date(p.date).getTime() > end - 7 * DAY && new Date(p.date).getTime() <= end).reduce((sum, p) => sum + p.volume, 0);
    return { volume, label: i === weeks - 1 ? 'This week' : new Date(end).toLocaleDateString([], { day: 'numeric', month: 'short' }) };
  });
}
export const hours = (minutes: number) => (minutes >= 600 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes)} min`);
export const secondsSince = (moment: string) => Math.max(0, Math.min(21_600, Math.round((Date.now() - new Date(moment).getTime()) / 1000)));
/** "8 × 60 kg", "8 reps" or "0:45" */
export const setText = (reps: number, kg: number, seconds: number | null) => (seconds ? `${clock(seconds)}${kg ? ` with ${kg} kg` : ''}` : kg ? `${reps} × ${kg} kg` : `${reps} reps`);
