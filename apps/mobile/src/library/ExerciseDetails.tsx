import { variantsOf, videoSearchUrl, type Credit, type Library, type LibraryItem } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { LILAC, useTheme } from '../theme';
import { Button, Card, Pill, Section, Text } from '../ui';
import BodyMap from './BodyMap';
import Figure from './Figure';
import { Chip, equipmentOf, musclesOnMap, namesOf } from './parts';

const CreditLine: React.FC<{ what: string; credit: Credit }> = ({ what, credit }) => (
  <Text kind="small" color="faint" accessibilityRole="link" onPress={() => void Linking.openURL(credit.source)}>{what}: {credit.author}, {credit.license}</Text>
);

/** A photo disappears when it cannot be loaded, the figure stays. */
const Photo: React.FC<{ item: LibraryItem }> = ({ item }) => {
  const [failed, setFailed] = useState(false);
  if (!item.image || failed) return null;
  return (
    <View style={{ gap: 6 }}>
      <Image accessibilityLabel={item.name} source={{ uri: mediaUrl(item.image.url) }} onError={() => setFailed(true)} resizeMode="contain" style={{ width: '100%', height: 240, borderRadius: 20, backgroundColor: '#ffffff' }} />
      <CreditLine what="Picture" credit={item.image} />
    </View>
  );
};

/** Everything about one exercise: how it looks, with what, how to do it, what it trains. */
const ExerciseDetails: React.FC<{ library: Library; item: LibraryItem; onSwitch: (item: LibraryItem) => void }> = ({ library, item, onSwitch }) => {
  const { colors } = useTheme();
  const equipment = equipmentOf(library, item);
  const facts = [item.category, item.level, item.mechanic && item.mechanic[0].toUpperCase() + item.mechanic.slice(1), item.force === 'push' ? 'Push' : item.force === 'pull' ? 'Pull' : null];
  return (
    <>
      {item.move && (
        <View style={{ gap: 6 }}>
          <View style={{ alignItems: 'center', borderRadius: 28, paddingTop: 10, backgroundColor: LILAC }}><Figure onTone move={item.move} equipment={equipment?.slug} height={250} /></View>
          <Text kind="small" color="faint">The figure shows the movement in general. Follow the steps for the details.</Text>
        </View>
      )}
      <Photo key={item.id} item={item} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{facts.flatMap((fact) => (fact ? [<Pill key={fact} label={fact} />] : []))}</View>
      <Section title="With what">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{variantsOf(library, item).map((v) => <Chip key={v.id} on={v.id === item.id} label={equipmentOf(library, v)?.name ?? 'No equipment'} onPress={() => onSwitch(v)} />)}</View>
        {!!equipment?.about && <Text color="quiet">{equipment.about}</Text>}
        {item.needs.length > 0 && <Text>You also need: {item.needs.join(', ').toLowerCase()}</Text>}
      </Section>
      <Section title="How to do it">
        <View style={{ gap: 12 }}>
          {item.steps.map((step, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised }}><Text kind="small" style={{ fontFamily: 'Archivo_700Bold' }}>{i + 1}</Text></View>
              <Text style={{ flex: 1, paddingTop: 3 }}>{step}</Text>
            </View>
          ))}
        </View>
        {item.credit && <CreditLine what="Text" credit={item.credit} />}
      </Section>
      <Section title="What it trains">
        <Card style={{ gap: 14 }}>
          <BodyMap height={230} levels={musclesOnMap(library, item)} label={`Trains ${namesOf(library, item.primary).join(', ')}`} />
          {library.muscles.filter((m) => item.primary.includes(m.id)).map((m) => <View key={m.id}><Text kind="strong">{m.name}</Text><Text color="quiet">{m.does}</Text></View>)}
          {item.secondary.length > 0 && <Text color="quiet">Also helps: {namesOf(library, item.secondary).join(', ').toLowerCase()}</Text>}
        </Card>
      </Section>
      <View style={{ gap: 10 }}>
        {item.video && <><Button look="plain" icon="play-circle-outline" label="Watch the video" onPress={() => Linking.openURL(item.video!.url)} /><CreditLine what="Video" credit={item.video} /></>}
        <Button look="plain" icon="smart-display" label="Find videos on YouTube" onPress={() => Linking.openURL(videoSearchUrl(item.name))} />
      </View>
    </>
  );
};

export default ExerciseDetails;
