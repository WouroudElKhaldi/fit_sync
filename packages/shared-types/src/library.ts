/** The exercise library as both apps keep it, and how to search it. Runs on the device, so it works offline. */
export interface Credit {
  author: string;
  license: string;
  source: string;
}
export interface LibraryMuscle {
  id: string;
  slug: string | null;
  name: string;
  latin: string | null;
  category: string;
  does: string | null;
  about: string | null;
  map: string[];
}
export interface LibraryEquipment {
  id: string;
  slug: string | null;
  name: string;
  kind: string | null;
  about: string | null;
  weights: number[];
  image: (Credit & { url: string; small: string }) | null;
}
export interface LibraryItem {
  id: string;
  name: string;
  family: string | null;
  category: string;
  level: string | null;
  force: string | null;
  mechanic: string | null;
  measure: 'REPS' | 'TIME';
  needs: string[];
  move: string | null;
  image: (Credit & { url: string; small: string }) | null;
  video: (Credit & { url: string }) | null;
  credit: Credit | null;
  description: string | null;
  steps: string[];
  equipmentId: string | null;
  primary: string[];
  secondary: string[];
}
export interface Library {
  version: string;
  muscles: LibraryMuscle[];
  equipment: LibraryEquipment[];
  exercises: LibraryItem[];
}
export interface LibraryFilter {
  text?: string;
  muscleId?: string;
  equipmentId?: string;
  category?: string;
  level?: string;
}

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/pull[ -]?ups?/g, 'pullup')
    .replace(/push[ -]?ups?/g, 'pushup')
    .replace(/sit[ -]?ups?/g, 'situp')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Every word has to start a word of the name, a muscle or the equipment. Exercises that fit better come first. */
export function searchLibrary(library: Library, { text = '', muscleId, equipmentId, category, level }: LibraryFilter): LibraryItem[] {
  const muscles = new Map(library.muscles.map((m) => [m.id, `${m.name} ${m.latin ?? ''} ${m.category}`]));
  const equipment = new Map(library.equipment.map((e) => [e.id, e.name]));
  const wanted = words(text);
  const scored: { item: LibraryItem; score: number }[] = [];
  for (const item of library.exercises) {
    if (category && item.category !== category) continue;
    if (level && item.level !== level) continue;
    if (equipmentId && item.equipmentId !== equipmentId) continue;
    const main = !muscleId || item.primary.includes(muscleId);
    if (!main && !item.secondary.includes(muscleId)) continue;
    let score = main ? 0 : -50;
    if (wanted.length) {
      const name = words(item.name);
      const around = words(`${item.primary.map((id) => muscles.get(id)).join(' ')} ${equipment.get(item.equipmentId ?? '') ?? ''} ${item.category}`);
      let all = true;
      for (const word of wanted) {
        if (name.includes(word)) score += 10;
        else if (name.some((w) => w.startsWith(word))) score += 7;
        else if (around.some((w) => w.startsWith(word))) score += 2;
        else all = false;
      }
      if (!all) continue;
      score += (item.image ? 1.5 : 0) + (item.video ? 1.5 : 0) + (item.level === 'Beginner' ? 1 : 0); // The well-known ones
      score -= name.length; // "Barbell Squat" before "Barbell Squat To A Bench"
    } else {
      score += (item.image ? 3 : 0) + (item.video ? 3 : 0) + (item.move ? 2 : 0) + (item.level === 'Beginner' ? 1 : 0);
    }
    scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name)).map((s) => s.item);
}

/** The same exercise with other equipment: one for each, the one you look at first. */
export function variantsOf(library: Library, item: LibraryItem): LibraryItem[] {
  if (!item.family) return [item];
  const found = new Map<string | null, LibraryItem>([[item.equipmentId, item]]);
  const family = library.exercises.filter((e) => e.family === item.family).sort((a, b) => a.name.length - b.name.length);
  for (const other of family) if (!found.has(other.equipmentId)) found.set(other.equipmentId, other);
  return [...found.values()];
}

/** The next weight that really exists on the rack, up or down. */
export function nextWeight(weights: number[], now: number, direction: 1 | -1): number {
  const steps = weights.length ? weights : null;
  if (!steps) return Math.max(0, now + direction * 2.5);
  if (direction > 0) return steps.find((w) => w > now + 0.001) ?? now + 2.5;
  return [...steps].reverse().find((w) => w < now - 0.001) ?? 0;
}

/** Where a new exercise starts: nothing, the empty bar, or something light. Adding weight is easier than noticing it was too much. */
export const startWeight = (weights: number[]) => (!weights.length || weights[0] === 0 || weights[0] >= 10 ? (weights[0] ?? 0) : weights[Math.floor(weights.length / 6)]);

export const categoriesOf = (library: Library) => [...new Set(library.exercises.map((e) => e.category))].sort();
/** Opens a search, because good videos for every exercise are not free to copy. */
export const videoSearchUrl = (name: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${name} exercise form`)}`;
