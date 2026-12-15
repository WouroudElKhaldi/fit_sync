export const shortDate = (value: string | Date) =>
  new Date(value).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
export const fullDate = (value: string | Date) =>
  new Date(value).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
export const time = (value: string | Date) =>
  new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const kg = (value: number) => `${Math.round(value).toLocaleString()} kg`;
export const initials = (name: string) =>
  name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The value a <input type="datetime-local"> needs, in the visitor's own time zone. */
export const toLocalInput = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;
