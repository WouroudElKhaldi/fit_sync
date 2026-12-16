import type { PostView } from '@fitsync/shared-types';
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { Card, Empty, Loading, Problem, type IconName } from '../ui';
import Pages from '../ui/Pages';
import PostCard from './PostCard';

const PAGE = 15;
/** Posts one by one, newest first. You swipe to the next, so the page never gets longer. Older ones load on the way. */
const Posts: React.FC<{ path: string; empty: { icon: IconName; title: string; note?: string; action?: { label: string; onPress: () => void } } }> = ({ path, empty }) => {
  const { data, error, reload } = useApi<PostView[]>(path);
  const [older, setOlder] = useState<PostView[]>([]);
  const [end, setEnd] = useState(false);
  const [gone, setGone] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const busy = useRef(false);
  if (!data) return error ? <Problem message={error} onRetry={reload} /> : <Loading />;
  const known = new Set(data.map((p) => p.id));
  const all = [...data, ...older.filter((p) => !known.has(p.id))].filter((p) => !gone.includes(p.id));
  const more = async () => {
    if (busy.current || !all.length) return;
    busy.current = true;
    setProblem(null);
    try {
      const next = await api<PostView[]>('GET', `${path}?before=${encodeURIComponent(all[all.length - 1].createdAt)}`);
      setOlder((before) => [...before, ...next]);
      setEnd(next.length < PAGE);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      busy.current = false;
    }
  };
  return (
    <View style={{ gap: 16 }}>
      {all.length ? <Pages name="Post" count={all.length} more={data.length >= PAGE && !end} onNearEnd={more} render={(i) => <PostCard key={all[i].id} post={all[i]} onGone={(id) => setGone([...gone, id])} />} /> : <Card><Empty {...empty} /></Card>}
      <Problem message={problem} onRetry={more} />
    </View>
  );
};

export default Posts;
