export interface Person { id: string; fullName: string; email: string }

export interface PlanSet { setIndex: number; expectedReps: number; expectedWeight: number; expectedSeconds: number | null }
export interface PlanExercise {
  id: string;
  exerciseId: string;
  equipmentId: string | null;
  restTimeSec: number | null;
  notes: string | null;
  exercise: { name: string; move?: string | null; image?: { url: string; small: string } | null; equipment?: { slug: string | null } | null };
  sets: PlanSet[];
}
export interface Plan {
  id: string;
  title: string;
  description: string | null;
  scheduledDate: string | null;
  createdById: string;
  clientId: string;
  client?: Person;
  exercises: PlanExercise[];
  session: { id: string; completedAt: string | null } | null;
}

export interface Exercise {
  id: string;
  name: string;
  description: string | null;
  steps: string[];
  equipmentId: string | null;
  equipment: { id: string; name: string } | null;
  muscles: { targetType: 'PRIMARY' | 'SECONDARY'; muscle: { name: string; category: string } }[];
}
export interface PagedExercises { data: Exercise[]; total: number; page: number; totalPages: number }

export interface LoggedSet extends PlanSet {
  id: string;
  actualReps: number | null;
  actualWeight: number | null;
  durationSec: number | null;
  restSec: number | null;
  status: 'PENDING' | 'COMPLETED' | 'MODIFIED' | 'SKIPPED';
  workoutExercise: { id: string; orderIndex: number; exercise: { name: string } };
}
export interface Session {
  id: string;
  startedAt: string;
  completedAt: string | null;
  totalVolume: number;
  clientNotes: string | null;
  trainerFeedback: string | null;
  trainerRating: number | null;
  workoutPlan: { id: string; title: string; client: Person };
  loggedSets: LoggedSet[];
}

export interface TrainerProfile {
  bio: string | null;
  education: string | null;
  certifications: string[];
  specialties: string[];
  rating: number;
  reviewCount: number;
  marketplaceActive: boolean;
  price: number | null;
  priceUnit: string | null;
}
export interface UserDetails extends Person {
  username: string;
  bio: string | null;
  role: 'USER' | 'TRAINER' | 'ADMIN';
  weightUnit: 'KG' | 'LB';
  lengthUnit: 'CM' | 'IN';
  notificationLeadMinutes: number;
  isPublic: boolean;
  messagesFrom: 'EVERYONE' | 'FOLLOWERS' | 'NO_ONE';
  followsFrom: 'EVERYONE' | 'ASK' | 'NO_ONE';
  commentsFrom: 'EVERYONE' | 'FOLLOWERS' | 'NO_ONE';
  onLeaderboard: boolean;
  trainerProfile: TrainerProfile | null;
}
