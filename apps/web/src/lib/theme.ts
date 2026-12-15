const KEY = 'fitsync_theme';

export const isLight = () => document.documentElement.classList.contains('light');

/** Your last choice, or what the computer uses. Called before the first paint. */
export function startTheme(): void {
  const saved = localStorage.getItem(KEY);
  const light = saved ? saved === 'light' : matchMedia('(prefers-color-scheme: light)').matches;
  document.documentElement.classList.toggle('light', light);
}

export function toggleTheme(): boolean {
  const light = document.documentElement.classList.toggle('light');
  localStorage.setItem(KEY, light ? 'light' : 'dark');
  return light;
}
