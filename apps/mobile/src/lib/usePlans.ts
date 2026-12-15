import { useEffect, useRef, useState } from 'react';
import { useUser } from './auth';
import { useOffline, withDraft, withDrafts } from './offline';
import { readCache } from './store';
import type { Plan } from './types';
import { useApi } from './useApi';

const listOf = (userId: string) => `/workouts/plans/client/${userId}`;

/** Your workouts, with what this phone has not sent yet. */
export function usePlans() {
  const state = useApi<Plan[]>(listOf(useUser().id));
  const offline = useOffline();
  return { ...state, data: state.data && withDrafts(state.data, offline) };
}

/** One workout. Without internet it comes from the list, so every planned workout can be trained. */
export function usePlan(planId: string) {
  const user = useUser();
  const { plans, drafts } = useOffline();
  const local = plans[planId]?.plan;
  const state = useApi<Plan>(local ? null : `/workouts/plans/${planId}`);
  const [listed, setListed] = useState<Plan | null>(null);
  const last = useRef<Plan | null>(null);
  useEffect(() => {
    void readCache<Plan[]>(listOf(user.id)).then((all) => setListed(all?.find((p) => p.id === planId) ?? null));
  }, [planId, user.id]);
  const plan = local ?? state.data ?? listed ?? last.current;
  if (plan) last.current = plan;
  return { ...state, data: plan && withDraft(plan, drafts[planId]), error: plan ? null : state.error, isLocal: !!local };
}
