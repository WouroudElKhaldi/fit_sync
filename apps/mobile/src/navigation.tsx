import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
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
  Builder: { planId?: string; clientId?: string } | undefined;
  MyPlan: undefined;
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

/** Floats over the page. Always dark, so it stands out on both themes. */
const TabBar: React.FC<BottomTabBarProps & { icons: Record<string, IconName> }> = ({ state, navigation, icons }) => {
  const { bottom } = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 14, right: 14, bottom: Math.max(bottom, 12), height: TAB_BAR, flexDirection: 'row', padding: 6, borderRadius: TAB_BAR / 2, backgroundColor: '#2a2733', elevation: 12, shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
      {state.routes.map((route, i) => {
        const on = state.index === i;
        const press = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!on && !event.defaultPrevented) navigation.navigate(route.name);
        };
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={route.name} accessibilityState={{ selected: on }} onPress={press} style={({ pressed }) => ({ flex: on ? 1.25 : 1, alignItems: 'center', justifyContent: 'center', borderRadius: 27, backgroundColor: on ? LILAC : 'transparent', opacity: pressed ? 0.7 : 1 })}>
            <Icon name={icons[route.name]} size={24} color={on ? INK : '#c4bfd0'} />
            <Text color={on ? INK : '#c4bfd0'} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.bold, fontSize: 11, lineHeight: 14 }}>{route.name}</Text>
          </Pressable>
        );
      })}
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
