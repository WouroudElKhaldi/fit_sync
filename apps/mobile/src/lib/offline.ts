import NetInfo from '@react-native-community/netinfo';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { api, ApiError } from './api';
import { readJson, writeJson } from './store';
import type { PersonalRecord, Plan, TrainingSet } from './types';

/**
 * Training works without internet. What you do is written on the phone first and sent afterwards.
 * Both requests may be sent twice without harm: the phone chooses the ids, and the server compares.
 */
export interface SetResult {
  status: 'COMPLETED' | 'MODIFIED' | 'SKIPPED';
  actualReps: number;
  actualWeight: number;
  durationSec: number | null;
  restSec: number | null;
  doneAt: string;
}
export interface Draft {
  planId: string;
  title: string;
  startedAt: string;
  completedAt?: string;
  clientNotes?: string;
  sets: Record<string, SetResult>;
  /** The stopwatch, kept as moments so it goes on when the app was closed */
  running?: { setId: string; since: string; restSec: number | null };
  restingSince?: string;
  /** Grows with every change; equal to `sent` when the server knows everything */
  revision: number;
  sent: number;
  problem?: string;
}
interface WaitingPlan { body: object; plan: Plan; problem?: string }
interface Offline {
  owner: string | null;
  online: boolean;
  drafts: Record<string, Draft>;
  plans: Record<string, WaitingPlan>;
  /** The records broken in workouts that were just sent */
  records: Record<string, PersonalRecord[]>;
  /** The posts that were made of them */
  posts: Record<string, string>;
}

const empty = { drafts: {}, plans: {}, records: {}, posts: {} };
let state: Offline = { owner: null, online: true, ...empty };
const listeners = new Set<() => void>();
const keyOf = (owner: string) => `offline:${owner}`;
let saving: Promise<unknown> = Promise.resolve();

function set(next: Partial<Offline>, save = true) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
  const { owner, drafts, plans } = state;
  // One after the other, so an older version never lands last.
  if (save && owner) saving = saving.then(() => writeJson(keyOf(owner), { drafts, plans })).catch(() => undefined);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useOffline = () => useSyncExternalStore(subscribe, () => state);
export const offline = () => state;
export const setOnline = (online: boolean) => {
  if (online !== state.online) set({ online }, false);
};

export const waiting = ({ drafts, plans }: Pick<Offline, 'drafts' | 'plans'>) =>
  new Set([...Object.keys(plans), ...Object.values(drafts).filter((d) => d.revision > d.sent).map((d) => d.planId)]).size;

/** After signing in: what this person still has on this phone. */
export async function openOffline(owner: string) {
  const saved = await readJson<Pick<Offline, 'drafts' | 'plans'>>(keyOf(owner));
  // What was sent some days ago is safe on the server.
  const keep = Object.entries(saved?.drafts ?? {}).filter(([, d]) => d.sent < d.revision || !d.completedAt || Date.now() - new Date(d.completedAt).getTime() < 3 * 86_400_000);
  set({ owner, ...empty, ...saved, drafts: Object.fromEntries(keep) }, false);
  void flush();
}
export function closeOffline(discard: boolean) {
  const { owner } = state;
  set({ owner: null, ...empty }, false);
  if (owner && discard) saving = saving.then(() => writeJson(keyOf(owner), empty)).catch(() => undefined);
}

// ─── Changes ─────────────────────────────────────────────
export function changeDraft(planId: string, change: (draft: Draft) => Partial<Draft>, begin?: Draft) {
  const before = state.drafts[planId] ?? begin;
  if (!before) return;
  const next = change(before);
  // Starting the stopwatch is only for this phone. Results are for the server.
  const tells = 'sets' in next || 'completedAt' in next || !state.drafts[planId];
  set({ drafts: { ...state.drafts, [planId]: { ...before, ...next, revision: before.revision + (tells ? 1 : 0) } } });
  if (tells) void flush();
}
export function discardDraft(planId: string) {
  const { [planId]: _gone, ...drafts } = state.drafts;
  set({ drafts });
}
export function addPlan(body: Record<string, unknown> & { id: string }, plan: Plan) {
  set({ plans: { ...state.plans, [body.id]: { body, plan } } });
  void flush();
}
export function discardPlan(id: string) {
  const { [id]: _gone, ...plans } = state.plans;
  set({ plans });
}

// ─── Sending ─────────────────────────────────────────────
let sending = false;
/** The server said no, and will say no again. Being offline or signed out is different: try later. */
const isRefusal = (error: unknown): error is ApiError => error instanceof ApiError && error.status >= 400 && error.status < 500 && ![401, 408, 429].includes(error.status);

export async function flush() {
  if (sending || !state.owner) return;
  sending = true;
  const { owner } = state;
  const same = () => state.owner === owner;
  try {
    for (const [id, waitingPlan] of Object.entries(state.plans)) {
      if (waitingPlan.problem) continue;
      try {
        await api('POST', '/workouts/plans', waitingPlan.body);
        if (!same()) return;
        discardPlan(id);
      } catch (error) {
        if (!same() || !isRefusal(error)) return;
        set({ plans: { ...state.plans, [id]: { ...waitingPlan, problem: error.message } } });
      }
    }
    for (const planId of Object.keys(state.drafts)) {
      const draft = state.drafts[planId];
      if (!draft || draft.problem || draft.revision === draft.sent || state.plans[planId]) continue;
      const { startedAt, completedAt, clientNotes, revision } = draft;
      try {
        const sets = Object.entries(draft.sets).map(([id, result]) => ({ id, ...result }));
        const saved = await api<{ records: PersonalRecord[]; post?: { id: string } | null }>('POST', '/workouts/sessions/sync', { planId, startedAt, completedAt, clientNotes, sets });
        if (!same()) return;
        const now = state.drafts[planId];
        if (!now) continue;
        if (completedAt && now.revision === revision) {
          set({ records: { ...state.records, [planId]: saved.records }, ...(saved.post && { posts: { ...state.posts, [planId]: saved.post.id } }) });
        }
        set({ drafts: { ...state.drafts, [planId]: { ...now, sent: revision } } });
      } catch (error) {
        if (!same() || !isRefusal(error)) return;
        const now = state.drafts[planId];
        if (now) set({ drafts: { ...state.drafts, [planId]: { ...now, problem: error.message } } });
      }
    }
  } finally {
    sending = false;
  }
  // Something changed while we were sending.
  if (state.online && Object.values(state.drafts).some((d) => !d.problem && d.revision > d.sent && !state.plans[d.planId])) void flush();
}

/** Sends again when the internet or the person comes back. */
export function watchConnection() {
  const stopNet = NetInfo.addEventListener(({ isConnected }) => {
    if (isConnected === false) setOnline(false);
    else void flush();
  });
  const app = AppState.addEventListener('change', (now) => now === 'active' && void flush());
  const timer = setInterval(() => waiting(state) && void flush(), 20_000);
  return () => {
    stopNet();
    app.remove();
    clearInterval(timer);
  };
}

// ─── Reading ─────────────────────────────────────────────
const isDone = (s: TrainingSet) => s.status === 'COMPLETED' || s.status === 'MODIFIED';

/** A plan from the server, with what this phone knows on top. */
export function withDraft(plan: Plan, draft: Draft | undefined): Plan {
  if (!draft) return plan;
  // The server knows everything we do, and more: the words of the coach.
  if (draft.sent === draft.revision && plan.session?.completedAt) return plan;
  const exercises = plan.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, ...draft.sets[s.id] })) }));
  const done = exercises.flatMap((e) => e.sets).filter((s) => isDone(s) && !s.expectedSeconds);
  return {
    ...plan,
    exercises,
    session: {
      id: plan.session?.id ?? plan.id,
      trainerFeedback: null,
      trainerRating: null,
      ...plan.session,
      startedAt: draft.startedAt,
      completedAt: draft.completedAt ?? null,
      clientNotes: draft.clientNotes ?? null,
      totalVolume: done.reduce((sum, s) => sum + (s.actualReps ?? 0) * (s.actualWeight ?? 0), 0),
    },
  };
}
/** All plans of a person: from the server, and those still waiting here. */
export const withDrafts = (plans: Plan[], { drafts, plans: local }: Offline): Plan[] => {
  const known = new Set(plans.map((p) => p.id));
  return [...plans, ...Object.values(local).map((w) => w.plan).filter((p) => !known.has(p.id))].map((p) => withDraft(p, drafts[p.id]));
};
