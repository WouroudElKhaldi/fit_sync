import { Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Some Android phones report too little room at the top, and then the clock covers the title. The height of the status bar is the least. */
export const useInsets = () => {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'android' ? { ...insets, top: Math.max(insets.top, StatusBar.currentHeight ?? 0) } : insets;
};
