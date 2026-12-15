import { Archivo_400Regular } from '@expo-google-fonts/archivo/400Regular';
import { Archivo_500Medium } from '@expo-google-fonts/archivo/500Medium';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/lib/auth';
import { Navigation } from './src/navigation';
import { LILAC, onFloor, ThemeProvider } from './src/theme';
import { Button, Text } from './src/ui';

/** The last safety net: a broken screen shows this, not a white page. */
class Catch extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 16, backgroundColor: onFloor.background }}>
        <Text kind="wall" color={onFloor.text}>That broke</Text>
        <Text color={onFloor.quiet}>Something went wrong on this screen. Your workouts are safe.</Text>
        <Button label="Start again" onPress={() => this.setState({ failed: false })} />
      </View>
    );
  }
}

const Start = () => {
  const { ready } = useAuth();
  const [loaded, failed] = useFonts({ Archivo_400Regular, Archivo_500Medium, Archivo_700Bold, BarlowCondensed_800ExtraBold });
  if (!ready || (!loaded && !failed)) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: onFloor.background }}><ActivityIndicator size="large" color={LILAC} /></View>;
  return <Navigation />;
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Catch>
          <AuthProvider>
            {/* The top of every screen is dark: the floor or a photo. */}
            <StatusBar style="light" />
            <Start />
          </AuthProvider>
        </Catch>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
