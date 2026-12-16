import type { Library, LibraryItem } from '@fitsync/shared-types';
import React from 'react';
import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { useTheme } from '../theme';
import { Icon, Text } from '../ui';
import Figure from './Figure';

export const namesOf = (library: Library, ids: string[]) => ids.flatMap((id) => library.muscles.find((m) => m.id === id)?.name ?? []);
export const equipmentOf = (library: Library, item: LibraryItem) => library.equipment.find((e) => e.id === item.equipmentId);
export const musclesOnMap = (library: Library, item: LibraryItem) => {
  const levels: Record<string, number> = {};
  for (const [ids, level] of [[item.secondary, 0.25], [item.primary, 1]] as const) for (const id of ids) for (const part of library.muscles.find((m) => m.id === id)?.map ?? []) levels[part] = level;
  return levels;
};

/** The photo when there is one, with the figure behind it for when there is no internet. */
export const Thumb: React.FC<{ library: Library; item: LibraryItem; size?: number }> = ({ library, item, size = 76 }) => {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised }}>
      {item.move ? <Figure still move={item.move} equipment={equipmentOf(library, item)?.slug} height={size * 0.9} /> : <Icon name={item.category === 'Stretching' ? 'self-improvement' : 'fitness-center'} size={30} color={colors.faint} />}
      {item.image && <Image source={{ uri: mediaUrl(item.image.small) }} contentFit="cover" transition={180} recyclingKey={item.id} accessible={false} style={{ position: 'absolute', width: size, height: size }} />}
    </View>
  );
};

export const Chip: React.FC<{ label: string; on?: boolean; onPress: () => void; icon?: React.ComponentProps<typeof Icon>['name'] }> = ({ label, on, onPress, icon }) => {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!on }} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 15, borderRadius: 22, backgroundColor: on ? colors.fill : colors.raised, opacity: pressed ? 0.7 : 1 })}>
      <Text kind="small" color={on ? 'onFill' : 'text'} style={{ fontFamily: 'Archivo_700Bold' }}>{label}</Text>
      {icon && <Icon name={icon} size={20} color={on ? colors.onFill : colors.text} />}
    </Pressable>
  );
};
