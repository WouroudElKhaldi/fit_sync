import React from 'react';
import { View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { clock, hours, startOfDay, weight } from '../lib/format';
import type { Analysis as Data } from '../lib/types';
import { useApi } from '../lib/useApi';
import BodyMap from '../library/BodyMap';
import { useLibrary } from '../library/useLibrary';
import { INK, ON_TONE, useTheme, type Tone } from '../theme';
import { Card, CountUp, Empty, Icon, Line, Loading, Problem, Section, Text } from '../ui';
import { BarbellChart } from '../ui/Barbell';

const ENOUGH = 10; // Sets a week where most people grow well
const DAY = 86_400_000;

const Spark: React.FC<{ values: number[] }> = ({ values }) => {
  const { colors } = useTheme();
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 72 + 2},${32 - ((v - low) / (high - low || 1)) * 28}`).join(' ');
  return <Svg width={76} height={34}><Polyline points={points} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
};

/** Twelve weeks, one square for each day. */
const Calendar: React.FC<{ days: string[] }> = ({ days }) => {
  const { colors } = useTheme();
  const trained = new Set(days.map(startOfDay));
  const start = new Date();
  start.setHours(12, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 77);
  return (
    <View accessible accessibilityLabel={`${trained.size} training days in twelve weeks`} style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: 12 }, (_, week) => (
        <View key={week} style={{ flex: 1, gap: 4 }}>
          {Array.from({ length: 7 }, (_, day) => {
            const date = startOfDay(start.getTime() + (week * 7 + day) * DAY);
            return <View key={day} style={{ aspectRatio: 1, borderRadius: 5, backgroundColor: trained.has(date) ? colors.primary : colors.raised, opacity: date > Date.now() ? 0 : 1 }} />;
          })}
        </View>
      ))}
    </View>
  );
};
const Block: React.FC<{ tone: Tone; value: number; digits?: number; unit?: string; label: string }> = ({ tone, value, digits, unit, label }) => <Card tone={tone} style={{ flex: 1, paddingHorizontal: 14 }}><CountUp value={value} digits={digits} unit={unit} color={INK} size={32} /><Text kind="small" color={ON_TONE.quiet} numberOfLines={2}>{label}</Text></Card>;
const Number: React.FC<{ value: string; label: string }> = ({ value, label }) => <View style={{ flex: 1 }}><Text kind="figure" style={{ fontSize: 36, lineHeight: 40 }}>{value}</Text><Text kind="small" color="quiet">{label}</Text></View>;

const Analysis: React.FC<{ userId: string }> = ({ userId }) => {
  const { colors } = useTheme();
  const { data, error, reload } = useApi<Data>(`/analysis/${userId}`);
  const { library } = useLibrary();
  if (!data) return error ? <Problem message={error} onRetry={reload} /> : <Loading />;
  if (!data.total.sessions) return <Card><Empty icon="query-stats" title="Nothing to analyse yet" note="The numbers start with the first finished workout." /></Card>;

  const levels: Record<string, number> = {};
  for (const m of data.muscles) for (const part of library?.muscles.find((x) => x.id === m.id)?.map ?? []) levels[part] = Math.max(levels[part] ?? 0, Math.min(1, m.setsPerWeek / ENOUGH));
  const most = Math.max(ENOUGH, ...data.muscles.map((m) => m.setsPerWeek));
  const sides = data.balance.push + data.balance.pull;

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Block tone="lilac" value={data.streak} label={data.streak === 1 ? 'week' : 'weeks in a row'} />
        <Block tone="peach" value={data.total.volume / 1000} digits={1} unit="t" label="lifted" />
        <Block tone="chalk" value={data.total.sessions} label="workouts" />
      </View>
      {data.advice.length > 0 && <Section title="What stands out">{data.advice.map((text) => <Card key={text} style={{ flexDirection: 'row', gap: 12, paddingVertical: 14 }}><Icon name="lightbulb-outline" color={colors.bronze} /><Text style={{ flex: 1 }}>{text}</Text></Card>)}</Section>}
      <Section title="Weight lifted"><Card><BarbellChart weeks={data.weeks.slice(-5).map((w, i, all) => ({ volume: w.volume, label: i === all.length - 1 ? 'This week' : new Date(w.endsAt).toLocaleDateString([], { day: 'numeric', month: 'short' }) }))} /></Card></Section>
      <Section title="Muscles">
        <Card style={{ gap: 14 }}>
          <Text kind="small" color="quiet">Sets a week, over the last four weeks. Helping muscles count half.</Text>
          <BodyMap height={250} levels={levels} label={`Most trained: ${data.muscles.slice(0, 3).map((m) => m.name).join(', ')}`} />
          <View style={{ gap: 8 }}>
            {data.muscles.slice(0, 12).map((m) => (
              <View key={m.id} accessible accessibilityLabel={`${m.name}: ${m.setsPerWeek} sets a week`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text kind="small" color={m.setsPerWeek ? 'text' : 'faint'} style={{ width: 92 }}>{m.name}</Text>
                <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.raised }}><View style={{ height: 10, borderRadius: 5, width: `${(m.setsPerWeek / most) * 100}%`, backgroundColor: colors.primary }} /></View>
                <Text kind="small" style={{ width: 30, textAlign: 'right', fontFamily: 'Archivo_700Bold' }}>{m.setsPerWeek}</Text>
              </View>
            ))}
          </View>
        </Card>
      </Section>
      <Section title="Time">
        <Card style={{ flexDirection: 'row', gap: 10 }}>
          <Number value={data.time.set === null ? '–' : clock(data.time.set)} label="one set" />
          <Number value={data.time.rest === null ? '–' : clock(data.time.rest)} label="rest" />
          <Number value={data.time.workout === null ? '–' : `${data.time.workout} min`} label="workout" />
        </Card>
      </Section>
      <Section title="Strength">
        <Card style={{ gap: 12 }}>
          <Text kind="small" color="quiet">An estimate of the most you could lift once.</Text>
          {data.strength.map((lift) => (
            <View key={lift.id} style={{ gap: 12 }}>
              <Line />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}><Text kind="strong" numberOfLines={2}>{lift.name}</Text><Text kind="small" color={lift.change >= 0 ? 'good' : 'danger'}>{lift.change > 0 ? '+' : ''}{lift.change}%</Text></View>
                <Spark values={lift.points.map((p) => p.best)} />
                <Text kind="strong" style={{ width: 62, textAlign: 'right' }}>{Math.round(lift.points[lift.points.length - 1].best)} kg</Text>
              </View>
            </View>
          ))}
          {!data.strength.length && <Empty icon="trending-up" title="Do an exercise twice to see a line" />}
        </Card>
      </Section>
      <Section title="Consistency">
        <Card style={{ gap: 18 }}>
          <Calendar days={data.days} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Number value={String(data.streak)} label="weeks in a row" />
            <Number value={`${data.last28Days.done}/${data.last28Days.planned}`} label="in 4 weeks" />
            <Number value={hours(data.total.minutes)} label="this year" />
          </View>
          {sides > 0 && (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text kind="small">Push, {data.balance.push} sets</Text><Text kind="small">Pull, {data.balance.pull} sets</Text></View>
              <View style={{ flexDirection: 'row', gap: 4, height: 12 }}><View style={{ flex: data.balance.push, borderRadius: 6, backgroundColor: colors.primary }} /><View style={{ flex: data.balance.pull, borderRadius: 6, backgroundColor: '#d69440' }} /></View>
            </View>
          )}
        </Card>
      </Section>
      <Text kind="small" color="faint" style={{ textAlign: 'center' }}>{weight(data.total.volume)} lifted in {data.total.sessions} workouts this year</Text>
    </>
  );
};

export default Analysis;
