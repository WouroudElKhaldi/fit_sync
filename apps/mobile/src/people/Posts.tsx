import type { PostView } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { Button, Card, Empty, Loading, Problem, type IconName } from '../ui';
import PostCard from './PostCard';

const PAGE = 15;
/** A list of posts, newest first, with older ones when you ask for them. */
const Posts: React.FC<{ path: string; empty: { icon: IconName; title: string; note?: string; action?: { label: string; onPress: () => void } } }> = ({ path, empty }) => {
  const { data, error, reload } = useApi<PostView[]>(path);
  const [older, setOlder] = useState<PostView[]>([]);
  const [end, setEnd] = useState(false);
  const [gone, setGone] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  if (!data) return error ? <Problem message={error} onRetry={reload} /> : <Loading />;
  const known = new Set(data.map((p) => p.id));
  const all = [...data, ...older.filter((p) => !known.has(p.id))].filter((p) => !gone.includes(p.id));
  const more = async () => {
    setProblem(null);
    try {
      const next = await api<PostView[]>('GET', `${path}?before=${encodeURIComponent(all[all.length - 1].createdAt)}`);
      setOlder([...older, ...next]);
      setEnd(next.length < PAGE);
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  return (
    <View style={{ gap: 16 }}>
      {all.map((post) => <PostCard key={post.id} post={post} onGone={(id) => setGone([...gone, id])} />)}
      {!all.length && <Card><Empty {...empty} /></Card>}
      <Problem message={problem} />
      {data.length >= PAGE && !end && <Button look="plain" label="Older posts" onPress={more} />}
    </View>
  );
};

export default Posts;
