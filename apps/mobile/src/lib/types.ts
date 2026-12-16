import type { DayFact } from '@fitsync/shared-types';

export type Role = 'USER' | 'TRAINER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
  bio?: string | null;
  avatar?: string | null;
}
export interface Person { id: string; fullName: string; email?: string; avatar?: string | null }

export interface TrainingSet {
  id: string;
  setIndex: number;
  expectedReps: number;
  expectedWeight: number;
  expectedSeconds: number | null;
  actualReps: number | null;
  actualWeight: number | null;
  durationSec: number | null;
  restSec: number | null;
  status: 'PENDING' | 'COMPLETED' | 'MODIFIED' | 'SKIPPED';
}
export interface PlanExercise {
  id: string;
  exerciseId: string;
  orderIndex: number;
  restTimeSec: number | null;
  notes: string | null;
  /** Only when it is done with something else than the exercise says */
  equipmentId: string | null;
  equipment?: { name: string } | null;
  exercise: { name: string; move?: string | null; /** Null when there is no photo of it */ image?: { url: string; small: string } | null; equipment?: { id: string; name: string; slug: string | null } | null };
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

export interface PersonalRecord { id: string; weight: number; reps: number | null; achievedAt: string; exercise: { id: string; name: string } }
export interface Measurement { id: string; weight: number; bodyFat: number | null; loggedAt: string }
export interface Analysis {
  weeks: { endsAt: string; sessions: number; sets: number; volume: number; minutes: number }[];
  streak: number;
  total: { sessions: number; volume: number; minutes: number };
  period: number;
  inPeriod: { done: number; planned: number };
  days: DayFact[];
  muscles: { id: string; name: string; sets: number; setsPerWeek: number; before: number }[];
  balance: { push: number; pull: number };
  time: { set: number | null; rest: number | null; workout: number | null };
  strength: { id: string; name: string; change: number; points: { at: string; best: number; weight: number; reps: number }[] }[];
  advice: string[];
}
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
  avatar: string | null;
  muted: boolean;
  hasMessages: boolean;
  mine: boolean;
  members?: number;
  createdById?: string;
}
export interface SentFile { id: string; file: string; name: string; type: string; size: number }
export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string | null;
  groupId: string | null;
  content: string;
  createdAt: string;
  sender: { fullName: string; avatar?: string | null };
  upload?: SentFile | null;
  workoutPlan: { id: string; title: string } | null;
}
