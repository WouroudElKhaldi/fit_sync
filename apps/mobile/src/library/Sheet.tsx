import React from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { IconButton, Text } from '../ui';
import { SheetPage } from '../ui/glass';

/** A full page on top of the page. */
const Sheet: React.FC<{ title: string; open: boolean; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }> = ({ title, open, onClose, children, footer }) => {
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <SheetPage style={{ paddingTop: top + 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 8, minHeight: 56 }}>
          <Text kind="heading" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 22, paddingBottom: footer ? 24 : bottom + 24 }}>{children}</ScrollView>
        {footer && <View style={{ padding: 14, paddingBottom: Math.max(bottom, 14), borderTopWidth: 1, borderColor: colors.border }}>{footer}</View>}
      </SheetPage>
    </Modal>
  );
};

export default Sheet;
