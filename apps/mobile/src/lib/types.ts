export type Role = 'USER' | 'TRAINER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
  bio?: string | null;
}
export interface Person { id: string; fullName: string; email?: string }

export interface TrainingSet {
  id: string;
  setIndex: number;
  expectedReps: number;
  expectedWeight: number;
  actualReps: number | null;
  actualWeight: number | null;
  status: 'PENDING' | 'COMPLETED' | 'MODIFIED' | 'SKIPPED';
}
export interface PlanExercise {
  id: string;
  exerciseId: string;
  orderIndex: number;
  restTimeSec: number | null;
  notes: string | null;
  exercise: { name: string; steps?: string[] };
  sets: TrainingSet[];
}
export interface PlanSession {
  id: string;
  startedAt: string;
  completedAt: string | null;
  totalVolume: number;
  trainerFeedback: string | null;
  trainerRating: number | null;
  clientNotes: string | null;
}
export interface Plan {
  id: string;
  title: string;
  description: string | null;
  scheduledDate: string | null;
  createdById: string;
  clientId: string;
  client?: { id?: string; fullName: string };
  createdBy?: { fullName: string };
  exercises: PlanExercise[];
  session: PlanSession | null;
}

export interface LibraryExercise {
  id: string;
  name: string;
  equipment: { name: string } | null;
  muscles: { targetType: 'PRIMARY' | 'SECONDARY'; muscle: { name: string } }[];
}
export interface PersonalRecord { id: string; weight: number; reps: number | null; achievedAt: string; exercise: { id: string; name: string } }
export interface Measurement { id: string; weight: number; bodyFat: number | null; loggedAt: string }
export interface Analytics {
  volumeData: { date: string; volume: number }[];
  summary: { weeklyTimeHours: number; totalSessionsThisWeek: number; weeklyGoalDays: number };
}

export interface CoachProfile {
  userId: string;
  bio: string | null;
  education: string | null;
  certifications: string[];
  specialties: string[];
  rating: number;
  reviewCount: number;
  price: number | null;
  priceUnit: string | null;
  user: Person;
}
export interface Client extends Person {
  workoutPlans: { title: string; session: { totalVolume: number; completedAt: string | null } | null }[];
}
export interface PendingConnection { id: string; requester: Person & { role: Role } }
export interface PendingInvitation { id: string; group: { name: string; createdBy: { fullName: string } } }

export interface Conversation {
  id: string;
  name: string;
  isGroup: boolean;
  lastMessage: string;
  rawTime: string;
  unreadCount: number;
  isOnline?: boolean;
}
export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string | null;
  groupId: string | null;
  content: string;
  createdAt: string;
  sender: { fullName: string };
  workoutPlan: { id: string; title: string } | null;
}
