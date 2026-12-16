import { AGE_GROUPS, KINDS, type Board, type BoardRow } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { count, hours } from '../lib/format';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import { Chip } from '../library/parts';
import { FONT, INK, ON_TONE, TONES, useTheme } from '../theme';
import { Avatar, Button, Card, Empty, Loading, Note, Problem, Section, Text } from '../ui';
import Menu from '../ui/Menu';
import { Enter } from '../ui/motion';
import Challenges from './Challenges';

const PERIODS = { week: 'This week', month: 'This month', year: 'This year' };
const SCOPES = { clients: 'My clients', following: 'People I follow', everyone: 'Everyone' };
const GENDERS = { WOMAN: 'Women', MAN: 'Men' };
const MEDALS = ['#ffd166', '#d9d6e3', '#e6a874'];

/** First, second and third on their steps. */
const Podium: React.FC<{ rows: BoardRow[]; onOpen: (id: string) => void }> = ({ rows, onOpen }) => (
  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
    {[rows[1], rows[0], rows[2]].map((row, i) => {
      if (!row) return <View key={i} style={{ flex: 1 }} />;
      const height = [92, 128, 70][i];
      return (
        <Enter key={row.id} from={{ y: 50 }} delay={[140, 0, 260][i]} style={{ flex: 1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Place ${row.place}: ${row.fullName}, ${row.points} points`} onPress={() => onOpen(row.id)} style={{ alignItems: 'center', gap: 6 }}>
            <View style={{ borderRadius: 50, borderWidth: 3, borderColor: MEDALS[row.place - 1] ?? MEDALS[2] }}><Avatar name={row.fullName} photo={row.avatar} size={i === 1 ? 72 : 56} /></View>
            <Text kind="strong" numberOfLines={1}>{row.me ? 'You' : row.fullName.split(' ')[0]}</Text>
            <View style={{ alignSelf: 'stretch', height, borderTopLeftRadius: 20, borderTopRightRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: [TONES.mint, TONES.lilac, TONES.peach][i] }}>
              <Text kind="figure" color={INK} style={{ fontSize: i === 1 ? 44 : 34, lineHeight: i === 1 ? 46 : 37 }}>{row.points}</Text>
              <Text kind="small" color={ON_TONE.quiet}>points</Text>
            </View>
          </Pressable>
        </Enter>
      );
    })}
  </View>
);

const Ranking: React.FC = () => {
  const { id, role } = useUser();
  const navigation = useNavigation();
  const { colors } = useTheme();
  const coach = role !== 'USER';
  const [scope, setScope] = useState<keyof typeof SCOPES>(coach ? 'clients' : 'following');
  const [period, setPeriod] = useState<keyof typeof PERIODS>('week');
  const [kind, setKind] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [open, setOpen] = useState<'scope' | 'period' | 'kind' | 'gender' | 'age' | 'points' | null>(null);
  const { note, run } = useWork();
  const groups = scope !== 'following';
  const { data, error, reload } = useApi<Board>(`/social/leaderboard?scope=${scope}&period=${period}${kind ? `&kind=${kind}` : ''}${groups && gender ? `&gender=${gender}` : ''}${groups && age ? `&age=${age}` : ''}`);
  const person = (userId: string) => navigation.navigate('Profile', { userId });
  const best = Math.max(1, ...(data?.rows.map((r) => r.points) ?? []));
  const pick = (set: (value: never) => void, options: Record<string, string>, all?: string) => [...(all ? [['', all]] : []), ...Object.entries(options)].map(([value, label]) => ({ label, onPress: () => set(value as never) }));
  const { clients: _, ...open2 } = SCOPES;
  const menus = {
    scope: { title: 'Who', items: pick(setScope, coach ? SCOPES : open2) },
    period: { title: 'When', items: pick(setPeriod, PERIODS) },
    kind: { title: 'Training', items: pick(setKind, KINDS, 'All training') },
    gender: { title: 'Women or men', items: pick(setGender, GENDERS, 'Everybody') },
    age: { title: 'Age', items: pick(setAge, Object.fromEntries(AGE_GROUPS.map((g) => [g.id, g.name])), 'All ages') },
    points: { title: 'How points work', items: [] },
  };
  const menu = open ? menus[open] : null;

  return (
    <View style={{ gap: 22 }}>
      <Challenges />
      <Section title="Ranking" action={{ label: 'How points work', onPress: () => setOpen('points') }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
          <Chip label={SCOPES[scope]} on onPress={() => setOpen('scope')} />
          <Chip label={PERIODS[period]} on onPress={() => setOpen('period')} />
          <Chip label={kind ? KINDS[kind as keyof typeof KINDS] : 'All training'} on={!!kind} onPress={() => setOpen('kind')} />
          {groups && <Chip label={gender ? GENDERS[gender as keyof typeof GENDERS] : 'Women and men'} on={!!gender} onPress={() => setOpen('gender')} />}
          {groups && <Chip label={AGE_GROUPS.find((g) => g.id === age)?.name ?? 'All ages'} on={!!age} onPress={() => setOpen('age')} />}
        </ScrollView>
        <Problem message={error} onRetry={reload} />
        {!data && !error && <Loading />}
        {data && scope === 'everyone' && !data.joined && (
          <Card tone="lilac" style={{ gap: 10 }}>
            <Text kind="strong" color={INK}>You are not on this list</Text>
            <Text color={ON_TONE.quiet}>Join, and everybody sees your name, your photo and your points. You can stop in Settings.</Text>
            <Button look="ink" label="Join" onPress={() => run(async () => { await api('PATCH', `/users/${id}`, { onLeaderboard: true }); await reload(); }, 'You are in.')} />
          </Card>
        )}
        <Note note={note} />
        {data && data.rows.length > 0 && (
          <View key={`${scope}${period}${kind}${gender}${age}`}>
            <Podium rows={data.rows} onOpen={person} />
            <Card style={{ paddingVertical: 8, borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
              {data.rows.map((row) => (
                <Pressable key={row.id} accessibilityRole="button" accessibilityLabel={`Place ${row.place}: ${row.fullName}, ${row.points} points`} onPress={() => person(row.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, marginHorizontal: -10, paddingHorizontal: 10, borderRadius: 18, ...(row.me && { backgroundColor: colors.raised }) }}>
                  <Text kind="figure" color={row.place < 4 ? 'text' : 'quiet'} style={{ width: 26, fontSize: 22, lineHeight: 26, textAlign: 'center' }}>{row.place}</Text>
                  <Avatar name={row.fullName} photo={row.avatar} size={40} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text kind="strong" numberOfLines={1}>{row.me ? 'You' : row.fullName}</Text>
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.raised }}><View style={{ height: 6, borderRadius: 3, width: `${(row.points / best) * 100}%`, backgroundColor: colors.primary }} /></View>
                    <Text kind="small" color="quiet">{count(row.workouts, 'workout')}, {hours(row.minutes)}</Text>
                  </View>
                  <Text style={{ fontFamily: FONT.wall, fontSize: 26, lineHeight: 30 }}>{row.points}</Text>
                </Pressable>
              ))}
            </Card>
          </View>
        )}
        {data && !data.rows.length && <Card><Empty icon="leaderboard" title="Nobody trained yet" note={scope === 'following' ? 'Follow people, and you see each other here.' : 'Try another time or another group.'} action={scope === 'following' ? { label: 'Find people', onPress: () => navigation.navigate('FindPeople') } : undefined} /></Card>}
      </Section>
      <Menu open={!!menu} title={menu?.title} items={menu?.items ?? []} onClose={() => setOpen(null)}>
        {open === 'points' && (
          <View style={{ gap: 10, paddingHorizontal: 14, paddingBottom: 14 }}>
            <Text>An hour of normal lifting is about 60 points.</Text>
            <Text>A weight counts by how heavy it is for you, compared to your own best.</Text>
            <Text>Moving your own body, like running or push-ups, counts a little more when you carry more. There is a limit.</Text>
            <Text>Age gives no points. It only decides your group.</Text>
          </View>
        )}
      </Menu>
    </View>
  );
};

export default Ranking;
