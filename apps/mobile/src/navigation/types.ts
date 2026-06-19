export type RootStackParamList = {
  Login: undefined;
  SignUp: undefined;
  EmailVerification: { email: string };
  ForgotPassword: undefined;
  VerifyResetCode: { email: string };
  ResetPassword: { email: string; code: string };
  RoleSelection: undefined;
  MainTabs: undefined;
  WorkoutLogger: { planId: string };
  WorkoutBuilder: { defaultDate?: string; addedExercises?: any[]; planId?: string; clientId?: string } | undefined;
  WorkoutDetails: { planId: string };
  ExerciseSelector: { initialExercises?: any[]; defaultWeight?: string } | undefined;
  PostWorkoutSummary: { sessionId?: string };
  ActiveChat: { conversationId?: string; isGroup?: boolean; title?: string };
  Settings: undefined;
  Notifications: undefined;
  TrainerProfile: { trainerId?: string };
  ClientDetails: { clientId: string; clientName?: string };
};

export type MainTabParamList = {
  Home: undefined;
  Log: undefined;
  Analytics: undefined;
  Market: undefined;
  Chat: undefined;
};
