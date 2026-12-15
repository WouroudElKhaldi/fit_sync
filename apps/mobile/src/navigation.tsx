import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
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
import { FONT, useTheme } from './theme';
import BuilderScreen from './training/BuilderScreen';
import PlanScreen from './training/PlanScreen';
import ProgressScreen from './training/ProgressScreen';
import SummaryScreen from './training/SummaryScreen';
import TodayScreen from './training/TodayScreen';
import TrainScreen from './training/TrainScreen';
import WorkoutScreen from './training/WorkoutScreen';
import { Icon, type IconName } from './ui';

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
const COACH: TabItem[] = [['Overview', 'dashboard', OverviewScreen], ['Clients', 'groups', ClientsScreen], ['My training', 'fitness-center', TodayScreen], ['Library', 'menu-book', LibraryScreen], ['Chat', 'forum', ChatsScreen]];

const Tabs = () => {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const tabs = useUser().role === 'USER' ? ATHLETE : COACH;
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.faint, tabBarLabelStyle: { fontFamily: FONT.bold, fontSize: 12, lineHeight: 17 }, tabBarStyle: { height: 70 + bottom, paddingTop: 7, paddingBottom: bottom + 7, backgroundColor: colors.card, borderTopColor: colors.border, elevation: 0 } }}>
      {tabs.map(([name, icon, component]) => <Tab.Screen key={name} name={name} component={component} options={{ tabBarIcon: ({ color }) => <Icon name={icon} size={26} color={color as string} /> }} />)}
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
