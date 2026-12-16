import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Choice, Field, Line, Section, Text } from '../ui';
import Stepper from '../ui/Stepper';
import Toggle from '../ui/Toggle';

export interface Training { weeklyGoalDays: number; birthYear: number | null; gender: 'WOMAN' | 'MAN' | null; onLeaderboard: boolean }

/** Your goal, and what decides your group in the ranking. */
const TrainingSettings: React.FC<{ value: Training; onChange: (changes: Partial<Training>) => void }> = ({ value, onChange }) => {
  const [year, setYear] = useState(value.birthYear ? String(value.birthYear) : '');
  useEffect(() => setYear(value.birthYear ? String(value.birthYear) : ''), [value.birthYear]);
  const changed = year !== (value.birthYear ? String(value.birthYear) : '');
  const valid = year === '' || (/^\d{4}$/.test(year) && +year >= 1910 && +year <= new Date().getFullYear() - 10);
  return (
    <Section title="Training">
      <Card style={{ gap: 16 }}>
        <Stepper label="Workouts each week" value={value.weeklyGoalDays} min={1} max={7} onChange={(weeklyGoalDays) => onChange({ weeklyGoalDays })} />
        <Line />
        <Toggle label="Show me in the ranking of everyone" note="Others see your name, your photo and your points. From 18 years." value={value.onLeaderboard} onChange={(onLeaderboard) => onChange({ onLeaderboard })} />
        <Text kind="small" color="quiet">These two only decide your group in the ranking. Nobody sees them, and they give no points.</Text>
        <Choice options={[{ value: 'WOMAN', label: 'Woman' }, { value: 'MAN', label: 'Man' }, { value: '', label: 'Not said' }]} value={value.gender ?? ''} onChange={(gender) => onChange({ gender: (gender || null) as Training['gender'] })} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Year you were born" keyboardType="number-pad" maxLength={4} placeholder="1998" value={year} onChangeText={setYear} /></View>
          {changed && <Button label="Save" disabled={!valid} onPress={() => onChange({ birthYear: year ? +year : null })} />}
        </View>
      </Card>
    </Section>
  );
};

export default TrainingSettings;
