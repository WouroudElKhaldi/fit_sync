import type { PersonCard } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { useTheme } from '../theme';
import { Button, Card, Empty, Icon, Line, PersonRow, Section, Text } from '../ui';
import Menu from '../ui/Menu';
import Toggle from '../ui/Toggle';

export interface Privacy { isPublic: boolean; messagesFrom: 'EVERYONE' | 'FOLLOWERS' | 'NO_ONE'; followsFrom: 'EVERYONE' | 'ASK' | 'NO_ONE'; commentsFrom: 'EVERYONE' | 'FOLLOWERS' | 'NO_ONE'; showRelative: boolean }
const WHO = { EVERYONE: 'Everyone', FOLLOWERS: 'Followers', NO_ONE: 'No one' };
const ASK = { EVERYONE: 'Everyone', ASK: 'Only who I accept', NO_ONE: 'No one' };
type Choice = 'messagesFrom' | 'followsFrom' | 'commentsFrom';
const ROWS: [key: Choice, label: string, options: Record<string, string>][] = [['messagesFrom', 'Who can message me', WHO], ['followsFrom', 'Who can follow me', ASK], ['commentsFrom', 'Who can comment on my posts', WHO]];

/** Every choice is saved at once. */
const PrivacySettings: React.FC<{ value: Privacy; onChange: (changes: Partial<Privacy>) => void }> = ({ value, onChange }) => {
  const { colors } = useTheme();
  const [open, setOpen] = useState<Choice | null>(null);
  const [limits, setLimits] = useState(false);
  const people = useApi<{ blocked: PersonCard[]; restricted: PersonCard[] }>('/social/limits');
  const row = ROWS.find(([key]) => key === open);
  const free = (path: string) => api('DELETE', path).then(people.reload, people.reload);
  const told = (people.data?.blocked.length ?? 0) + (people.data?.restricted.length ?? 0);
  const line = (label: string, note: string, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={`${label}: ${note}`} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, opacity: pressed ? 0.6 : 1 })}>
      <Text kind="strong" style={{ flex: 1 }}>{label}</Text><Text color="quiet" style={{ flexShrink: 1, textAlign: 'right' }}>{note}</Text><Icon name="chevron-right" size={20} color={colors.faint} />
    </Pressable>
  );
  return (
    <Section title="Privacy">
      <Card style={{ gap: 4, paddingVertical: 10 }}>
        <Toggle label="Private profile" note={value.isPublic ? 'Everyone can see your finished workouts.' : 'Only followers you accept see your finished workouts.'} value={!value.isPublic} onChange={(on) => onChange({ isPublic: !on })} />
        <Line />
        {ROWS.map(([key, label, options]) => line(label, key === 'followsFrom' && !value.isPublic && value.followsFrom === 'EVERYONE' ? ASK.ASK : options[value[key]], () => setOpen(key)))}
        <Line />
        <Toggle label="Show strength for my weight" note={'Posts can say "1.2 × body weight". Your weight itself is never shown.'} value={value.showRelative} onChange={(showRelative) => onChange({ showRelative })} />
        <Line />
        {line('Blocked and restricted', told ? String(told) : 'Nobody', () => setLimits(true))}
      </Card>
      <Menu open={!!row} title={row?.[1]} onClose={() => setOpen(null)} items={row ? Object.entries(row[2]).map(([key, label]) => ({ label, icon: value[row[0]] === key ? 'radio-button-checked' as const : 'radio-button-unchecked' as const, onPress: () => onChange({ [row[0]]: key }) })) : []} />
      <Menu open={limits} title="Blocked and restricted" onClose={() => setLimits(false)} items={[]}>
        <View style={{ paddingHorizontal: 14, paddingBottom: 10 }}>
          {people.data?.blocked.map((p) => <PersonRow key={p.id} name={p.fullName} photo={p.avatar} note="Blocked"><Button look="plain" label="Unblock" onPress={() => free(`/messages/block/${p.id}`)} /></PersonRow>)}
          {people.data?.restricted.map((p) => <PersonRow key={p.id} name={p.fullName} photo={p.avatar} note="Restricted"><Button look="plain" label="Undo" onPress={() => free(`/social/restrict/${p.id}`)} /></PersonRow>)}
          {!told && <Empty icon="block" title="Nobody" />}
        </View>
      </Menu>
    </Section>
  );
};

export default PrivacySettings;
