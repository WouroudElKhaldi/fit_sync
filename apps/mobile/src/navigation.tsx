import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NotificationsScreen from './account/NotificationsScreen';
import SettingsScreen from './account/SettingsScreen';
import { ForgotScreen, ResetScreen, SignInScreen, SignUpScreen, VerifyScreen } from './account/SignInScreens';
import ChatsScreen from './chat/ChatsScreen';
import PeopleScreen from './chat/PeopleScreen';
import ThreadScreen from './chat/ThreadScreen';
import ClientScreen from './coaching/ClientScreen';
import ClientsScreen from './coaching/ClientsScreen';
import CoachScreen from './coaching/CoachScreen';
import FindCoachScreen from './coaching/FindCoachScreen';
import OverviewScreen from './coaching/OverviewScreen';
import ReviewScreen from './coaching/ReviewScreen';
import { useAuth, useUser } from './lib/auth';
import ExerciseScreen from './library/ExerciseScreen';
import LibraryScreen from './library/LibraryScreen';
import { FONT, INK, LILAC, useTheme } from './theme';
import BuilderScreen from './training/BuilderScreen';
import PlanScreen from './training/PlanScreen';
import ProgressScreen from './training/ProgressScreen';
import SummaryScreen from './training/SummaryScreen';
import TodayScreen from './training/TodayScreen';
import TrainScreen from './training/TrainScreen';
import WorkoutScreen from './training/WorkoutScreen';
import { Icon, TAB_BAR, Text, type IconName } from './ui';
import { Drop, Glass } from './ui/glass';

export interface OpenChat { id: string; name: string; isGroup?: boolean }
export type Screens = {
  SignIn: { message?: string } | undefined;
  SignUp: undefined;
  Verify: { email: string };
  Forgot: { email?: string } | undefined;
  Reset: { email: string };
  Tabs: { screen: string } | undefined;
  Workout: { planId: string };
  Train: { planId: string };
  Summary: { planId: string };
  Exercise: { exerciseId: string };
  FindCoach: undefined;
  /** `date`: the day you were looking at */
  Builder: { planId?: string; clientId?: string; date?: string } | undefined;
  MyPlan: { date?: string } | undefined;
  CoachProfile: { userId: string };
  Client: { clientId: string };
  Review: { sessionId: string };
  Thread: OpenChat;
  People: undefined;
  Settings: undefined;
  Notifications: undefined;
};
export type Props<Name extends keyof Screens> = NativeStackScreenProps<Screens, Name>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends Screens {}
  }
}

const Stack = createNativeStackNavigator<Screens>();
const Tab = createBottomTabNavigator();

type TabItem = [name: string, icon: IconName, component: React.ComponentType];
const ATHLETE: TabItem[] = [['Today', 'bolt', TodayScreen], ['Plan', 'event-note', PlanScreen], ['Progress', 'show-chart', ProgressScreen], ['Library', 'menu-book', LibraryScreen], ['Chat', 'forum', ChatsScreen]];
const COACH: TabItem[] = [['Overview', 'dashboard', OverviewScreen], ['Clients', 'groups', ClientsScreen], ['Training', 'fitness-center', TodayScreen], ['Library', 'menu-book', LibraryScreen], ['Chat', 'forum', ChatsScreen]];

/** Floats over the page: glass that shows the page through, with a drop that glides to the chosen tab. */
const TabBar: React.FC<BottomTabBarProps & { icons: Record<string, IconName> }> = ({ state, navigation, icons }) => {
  const { bottom } = useSafeAreaInsets();
  const { colors, glass } = useTheme();
  const [width, setWidth] = useState(0);
  const chosen = glass ? colors.text : INK;
  return (
    <View style={{ position: 'absolute', left: 14, right: 14, bottom: Math.max(bottom, 12), borderRadius: TAB_BAR / 2, elevation: glass ? 0 : 10, shadowColor: '#000000', shadowOpacity: colors.isDark ? 0.4 : 0.14, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, ...(!glass && { backgroundColor: colors.card }) }}>
      <Glass round={TAB_BAR / 2} style={{ height: TAB_BAR, padding: 5, ...(!glass && { borderWidth: 1, borderColor: colors.border }) }}>
        <View accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flex: 1, flexDirection: 'row' }}>
          <Drop index={state.index} count={state.routes.length} width={width} style={glass ? { borderRadius: 27, backgroundColor: colors.isDark ? 'rgba(195,177,255,0.3)' : 'rgba(113,80,214,0.16)', borderWidth: 1, borderColor: colors.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.95)' } : { borderRadius: 27, backgroundColor: LILAC }} />
          {state.routes.map((route, i) => {
            const on = state.index === i;
            const press = () => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!on && !event.defaultPrevented) navigation.navigate(route.name);
            };
            return (
              <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={route.name} accessibilityState={{ selected: on }} onPress={press} style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                <Icon name={icons[route.name]} size={24} color={on ? chosen : colors.quiet} />
                <Text color={on ? chosen : colors.quiet} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.bold, fontSize: 11, lineHeight: 14 }}>{route.name}</Text>
              </Pressable>
            );
          })}
        </View>
      </Glass>
    </View>
  );
};

const Tabs = () => {
  const tabs = useUser().role === 'USER' ? ATHLETE : COACH;
  const icons = Object.fromEntries(tabs.map(([name, icon]) => [name, icon]));
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} icons={icons} />}>
      {tabs.map(([name, , component]) => <Tab.Screen key={name} name={name} component={component} />)}
    </Tab.Navigator>
  );
};

export const Navigation = () => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const base = colors.isDark ? DarkTheme : DefaultTheme;
  return (
    <NavigationContainer theme={{ ...base, colors: { ...base.colors, background: colors.background, primary: colors.primary, text: colors.text, card: colors.card, border: colors.border } }}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        {user ? (
          <>
            <Stack.Screen name="Tabs" component={Tabs} />
            <Stack.Screen name="Workout" component={WorkoutScreen} />
            <Stack.Screen name="Train" component={TrainScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="Summary" component={SummaryScreen} options={{ gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="Builder" component={BuilderScreen} />
            <Stack.Screen name="Exercise" component={ExerciseScreen} />
            <Stack.Screen name="FindCoach" component={FindCoachScreen} />
            <Stack.Screen name="MyPlan" component={PlanScreen} />
            <Stack.Screen name="CoachProfile" component={CoachScreen} />
            <Stack.Screen name="Client" component={ClientScreen} />
            <Stack.Screen name="Review" component={ReviewScreen} />
            <Stack.Screen name="Thread" component={ThreadScreen} />
            <Stack.Screen name="People" component={PeopleScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="SignIn" component={SignInScreen} />
            <Stack.Screen name="SignUp" component={SignUpScreen} />
            <Stack.Screen name="Verify" component={VerifyScreen} />
            <Stack.Screen name="Forgot" component={ForgotScreen} />
            <Stack.Screen name="Reset" component={ResetScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
