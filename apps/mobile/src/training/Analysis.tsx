import { daysOf, KINDS, levelsOf, onlyMuscle, STEP_COLORS, type Kind } from '@fitsync/shared-types';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { clock, hours, weight } from '../lib/format';
import type { Analysis as Data } from '../lib/types';
import { useApi } from '../lib/useApi';
import BodyMap from '../library/BodyMap';
import { Chip } from '../library/parts';
import Sheet from '../library/Sheet';
import { useLibrary } from '../library/useLibrary';
import { INK, ON_TONE, useTheme, type Tone } from '../theme';
import { Card, CountUp, Empty, Icon, Line, Loading, Problem, Section, Text } from '../ui';
import { BarbellChart } from '../ui/Barbell';
import Squares, { Scale } from './Squares';

const PERIODS: [days: number, label: string, text: string][] = [[7, 'Week', 'the last 7 days'], [28, '4 weeks', 'the last four weeks'], [84, '12 weeks', 'the last twelve weeks'], [365, 'Year', 'this year']];

const Spark: React.FC<{ values: number[] }> = ({ values }) => {
  const { colors } = useTheme();
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 72 + 2},${32 - ((v - low) / (high - low || 1)) * 28}`).join(' ');
  return <Svg width={76} height={34}><Polyline points={points} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
};
const Block: React.FC<{ tone: Tone; value: number; digits?: number; unit?: string; label: string }> = ({ tone, value, digits, unit, label }) => <Card tone={tone} style={{ flex: 1, paddingHorizontal: 14 }}><CountUp value={value} digits={digits} unit={unit} color={INK} size={32} /><Text kind="small" color={ON_TONE.quiet} numberOfLines={2}>{label}</Text></Card>;
const Number: React.FC<{ value: string; label: string }> = ({ value, label }) => <View style={{ flex: 1 }}><Text kind="figure" style={{ fontSize: 36, lineHeight: 40 }}>{value}</Text><Text kind="small" color="quiet">{label}</Text></View>;
const Chips: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>{children}</ScrollView>;

const Analysis: React.FC<{ userId: string }> = ({ userId }) => {
  const { colors } = useTheme();
  const [period, setPeriod] = useState(28);
  const [kind, setKind] = useState<Kind | null>(null);
  const [muscle, setMuscle] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const answer = useApi<Data>(`/analysis/${userId}?days=${period}${kind ? `&kind=${kind}` : ''}`);
  const [last, setLast] = useState<Data | null>(null);
  if (answer.data && answer.data !== last) setLast(answer.data);
  const { library } = useLibrary();
  // While another filter loads the old numbers stay, so the page does not jump.
  const data = answer.data ?? last;

  const trains = useMemo(() => new Map(library?.exercises.map((e) => [e.id, [...e.primary, ...e.secondary]])), [library]);
  const days = useMemo(() => daysOf(muscle ? onlyMuscle(data?.days ?? [], muscle, (id) => !!trains.get(id)?.includes(muscle)) : (data?.days ?? [])), [data, muscle, trains]);
  if (!data) return answer.error ? <Problem message={answer.error} onRetry={answer.reload} /> : <Loading />;
  if (!data.total.sessions && !kind) return <Card><Empty icon="query-stats" title="Nothing to analyse yet" note="The numbers start with the first finished workout." /></Card>;

  const day = chosen ? days.get(chosen) : undefined;
  const mapOf = (id: string) => library?.muscles.find((x) => x.id === id)?.map ?? [];
  const nameOf = (id: string) => data.muscles.find((m) => m.id === id)?.name ?? '';
  // The muscles of one day, or of the whole period.
  const sets: Record<string, number> = chosen ? (day?.muscles ?? {}) : Object.fromEntries(data.muscles.filter((m) => m.sets > 0 && (!muscle || m.id === muscle)).map((m) => [m.id, m.sets]));
  const steps = levelsOf(muscle && !chosen ? Object.fromEntries(data.muscles.map((m) => [m.id, m.sets])) : sets);
  const levels: Record<string, number> = {};
  for (const id of Object.keys(sets)) for (const part of mapOf(id)) levels[part] = Math.max(levels[part] ?? 0, steps[id] ?? 0);
  const ranked = Object.entries(sets).sort((a, b) => b[1] - a[1]);
  const most = Math.max(1, ...ranked.map(([, n]) => n));
  const shades = STEP_COLORS[colors.isDark ? 'dark' : 'light'];
  const span = PERIODS.find(([n]) => n === period)![2];
  const lifts = data.strength.filter((lift) => !muscle || trains.get(lift.id)?.includes(muscle));
  const sides = data.balance.push + data.balance.pull;

  return (
    <View style={{ gap: 22, opacity: answer.data ? 1 : 0.6 }}>
      <View style={{ gap: 10 }}>
        <Chips label="Period">{PERIODS.map(([value, label]) => <Chip key={value} label={label} on={period === value} onPress={() => { setPeriod(value); setChosen(null); }} />)}</Chips>
        <Chips label="Type">
          <Chip label={muscle ? nameOf(muscle) : 'All muscles'} on={!!muscle} icon="expand-more" onPress={() => setChoosing(true)} />
          {(Object.keys(KINDS) as Kind[]).map((value) => <Chip key={value} label={KINDS[value]} on={kind === value} onPress={() => { setKind(kind === value ? null : value); setChosen(null); }} />)}
        </Chips>
      </View>
      <Section title="Consistency">
        <Card style={{ gap: 18 }}>
          <Squares days={days} chosen={chosen} onChoose={setChosen} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Number value={String(data.streak)} label={data.streak === 1 ? 'week' : 'weeks in a row'} />
            <Number value={`${data.inPeriod.done}/${data.inPeriod.planned}`} label="done of planned" />
            <Number value={hours(data.total.minutes)} label="this year" />
          </View>
        </Card>
      </Section>
      <Section title={chosen ? `Muscles on ${new Date(`${chosen}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'long' })}` : 'Muscles'} action={chosen ? { label: 'Show all', onPress: () => setChosen(null) } : undefined}>
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text kind="small" color="quiet" style={{ flex: 1 }}>Sets {chosen ? 'on this day' : `in ${span}`}. Helping muscles count half.</Text><Scale /></View>
          <BodyMap height={270} levels={levels} label={ranked.length ? `Most trained: ${ranked.slice(0, 3).map(([id]) => nameOf(id)).join(', ')}` : 'Nothing trained'} />
          {!ranked.length && <Text color="quiet" style={{ textAlign: 'center' }}>{chosen ? 'No training on this day.' : `Nothing in ${span}.`}</Text>}
          <View style={{ gap: 8 }}>
            {ranked.slice(0, 14).map(([id, n]) => (
              <View key={id} accessible accessibilityLabel={`${nameOf(id)}: ${n} sets`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text kind="small" style={{ width: 92 }}>{nameOf(id)}</Text>
                <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.raised }}><View style={{ height: 10, borderRadius: 5, width: `${(n / most) * 100}%`, backgroundColor: shades[steps[id] ?? 0] }} /></View>
                <Text kind="small" style={{ width: 34, textAlign: 'right', fontFamily: 'Archivo_700Bold' }}>{n}</Text>
              </View>
            ))}
          </View>
        </Card>
      </Section>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Block tone="lilac" value={data.total.sessions} label="workouts this year" />
        <Block tone="peach" value={data.total.volume / 1000} digits={1} unit="t" label="lifted" />
        <Block tone="chalk" value={data.time.workout ?? 0} unit="min" label="for one workout" />
      </View>
      {data.advice.length > 0 && !muscle && <Section title="What stands out">{data.advice.map((text) => <Card key={text} style={{ flexDirection: 'row', gap: 12, paddingVertical: 14 }}><Icon name="lightbulb-outline" color={colors.bronze} /><Text style={{ flex: 1 }}>{text}</Text></Card>)}</Section>}
      {data.weeks.some((w) => w.volume > 0) && <Section title="Weight lifted"><Card><BarbellChart weeks={data.weeks.slice(-5).map((w, i, all) => ({ volume: w.volume, label: i === all.length - 1 ? 'This week' : new Date(w.endsAt).toLocaleDateString([], { day: 'numeric', month: 'short' }) }))} /></Card></Section>}
      <Section title="Time and balance">
        <Card style={{ gap: 18 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Number value={data.time.set === null ? '–' : clock(data.time.set)} label="one set" />
            <Number value={data.time.rest === null ? '–' : clock(data.time.rest)} label="rest" />
          </View>
          {sides > 0 && (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text kind="small">Push, {data.balance.push} sets</Text><Text kind="small">Pull, {data.balance.pull} sets</Text></View>
              <View style={{ flexDirection: 'row', gap: 4, height: 12 }}><View style={{ flex: data.balance.push, borderRadius: 6, backgroundColor: colors.primary }} /><View style={{ flex: data.balance.pull, borderRadius: 6, backgroundColor: '#d69440' }} /></View>
            </View>
          )}
        </Card>
      </Section>
      {kind !== 'cardio' && kind !== 'stretching' && (
        <Section title="Strength">
          <Card style={{ gap: 12 }}>
            <Text kind="small" color="quiet">An estimate of the most you could lift once.</Text>
            {lifts.map((lift) => (
              <View key={lift.id} style={{ gap: 12 }}>
                <Line />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}><Text kind="strong" numberOfLines={2}>{lift.name}</Text><Text kind="small" color={lift.change >= 0 ? 'good' : 'danger'}>{lift.change > 0 ? '+' : ''}{lift.change}%</Text></View>
                  <Spark values={lift.points.map((p) => p.best)} />
                  <Text kind="strong" style={{ width: 62, textAlign: 'right' }}>{Math.round(lift.points[lift.points.length - 1].best)} kg</Text>
                </View>
              </View>
            ))}
            {!lifts.length && <Empty icon="trending-up" title="Do an exercise twice to see a line" />}
          </Card>
        </Section>
      )}
      <Text kind="small" color="faint" style={{ textAlign: 'center' }}>{weight(data.total.volume)} lifted in {data.total.sessions} workouts this year</Text>
      <Sheet title="Which muscle?" open={choosing} onClose={() => setChoosing(false)}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="All muscles" on={!muscle} onPress={() => { setMuscle(null); setChoosing(false); }} />
          {[...data.muscles].sort((a, b) => a.name.localeCompare(b.name)).map((m) => <Chip key={m.id} label={m.name} on={muscle === m.id} onPress={() => { setMuscle(m.id); setChosen(null); setChoosing(false); }} />)}
        </View>
      </Sheet>
    </View>
  );
};

export default Analysis;
