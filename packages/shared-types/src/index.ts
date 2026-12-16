import { z } from 'zod';
export * from './movement';
export * from './focus';
export * from './body';
export * from './library';
export * from './effort';
export * from './social';
export * from './emoji';

export enum Role {
  USER = 'USER',
  TRAINER = 'TRAINER',
  ADMIN = 'ADMIN',
}

export enum SetStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  MODIFIED = 'MODIFIED',
  SKIPPED = 'SKIPPED',
}

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(8).max(200);
const code = z.string().regex(/^\d{6}$/, 'must be 6 digits');
const text = (max: number) => z.string().trim().max(max);

export const RegisterUserSchema = z.object({
  email,
  username: text(40).min(3),
  password,
  fullName: text(100).min(2),
  // Admin accounts are only made by another admin.
  role: z.enum([Role.USER, Role.TRAINER]).default(Role.USER),
});

export const LoginSchema = z.object({ email, password: z.string().min(1).max(200) });
export const EmailSchema = z.object({ email });
export const VerifySchema = z.object({ email, code });
export const ResetPasswordSchema = z.object({ email, code, newPassword: password });

export const AdminCreateUserSchema = z.object({
  email,
  username: text(40).min(3),
  fullName: text(100).min(2),
  role: z.nativeEnum(Role).default(Role.USER),
});

export const UpdateTrainerProfileSchema = z.object({
  bio: text(2000).nullish(),
  education: text(500).nullish(),
  certifications: z.array(text(120)).max(30).optional(),
  specialties: z.array(text(120)).max(30).optional(),
  marketplaceActive: z.boolean().optional(),
  price: z.coerce.number().nonnegative().max(100000).nullish(),
  priceUnit: text(30).nullish(),
});

export const UpdateUserSchema = z.object({
  fullName: text(100).min(2).optional(),
  email: email.optional(),
  username: text(40).min(3).optional(),
  bio: text(2000).nullish(),
  // The mobile app used to send LBS, which the database does not know.
  weightUnit: z.preprocess((v) => (v === 'LBS' ? 'LB' : v), z.enum(['KG', 'LB']).optional()),
  lengthUnit: z.enum(['CM', 'IN']).optional(),
  notificationLeadMinutes: z.coerce.number().int().min(0).max(10080).optional(),
  weeklyGoalDays: z.coerce.number().int().min(0).max(7).optional(),
  weeklyGoalHours: z.coerce.number().min(0).max(168).optional(),
  weeklyGoalCalories: z.coerce.number().min(0).max(100000).optional(),
  isPublic: z.boolean().optional(),
  messagesFrom: z.enum(['EVERYONE', 'FOLLOWERS', 'NO_ONE']).optional(),
  followsFrom: z.enum(['EVERYONE', 'ASK', 'NO_ONE']).optional(),
  commentsFrom: z.enum(['EVERYONE', 'FOLLOWERS', 'NO_ONE']).optional(),
  showRelative: z.boolean().optional(),
  birthYear: z.number().int().min(1910).max(new Date().getFullYear() - 10).nullish(),
  gender: z.enum(['WOMAN', 'MAN']).nullish(),
  onLeaderboard: z.boolean().optional(),
  role: z.nativeEnum(Role).optional(),
  password: password.optional(),
  trainerProfile: UpdateTrainerProfileSchema.optional(),
});

const moment = z.string().datetime({ offset: true });

/** A whole workout as the phone knows it. Sent again and again while training, and once the internet is back. */
export const SyncSessionSchema = z.object({
  planId: z.string().uuid(),
  startedAt: moment,
  completedAt: moment.optional(),
  clientNotes: text(5000).optional(),
  sets: z
    .array(
      z.object({
        id: z.string().uuid(),
        status: z.enum([SetStatus.COMPLETED, SetStatus.MODIFIED, SetStatus.SKIPPED]),
        actualReps: z.number().int().min(0).max(10000),
        actualWeight: z.number().min(0).max(10000),
        durationSec: z.number().int().min(0).max(21600).nullish(),
        restSec: z.number().int().min(0).max(21600).nullish(),
        doneAt: moment.optional(),
      }),
    )
    .max(2000),
});
export type SyncSessionDto = z.infer<typeof SyncSessionSchema>;

export const LogSetSchema = z.object({
  actualReps: z.number().int().min(0).max(10000).optional(),
  actualWeight: z.number().min(0).max(10000).optional(),
  status: z.nativeEnum(SetStatus).optional(),
});

export const FeedbackSchema = z.object({
  trainerFeedback: text(5000).optional(),
  trainerRating: z.number().int().min(1).max(5).optional(),
});

export const BiometricSchema = z.object({
  weight: z.coerce.number().positive().max(1000),
  height: z.coerce.number().positive().max(300).optional(),
  bodyFat: z.coerce.number().min(0).max(100).optional(),
  leanMass: z.coerce.number().min(0).max(1000).optional(),
});

export const PersonalRecordSchema = z.object({
  weight: z.coerce.number().min(0).max(10000),
  reps: z.coerce.number().int().min(1).max(10000).optional(),
});

export type RegisterUserDto = z.infer<typeof RegisterUserSchema>;

export const PlanSetSchema = z.object({
  /** Chosen by the phone, so it can train a plan it made without internet */
  id: z.string().uuid().optional(),
  setIndex: z.number().int().min(0).max(100),
  /** For a plank, a stretch or cardio: how long instead of how many */
  expectedSeconds: z.number().int().min(1).max(21600).nullish(),
  expectedReps: z.number().int().positive().max(1000),
  expectedWeight: z.number().nonnegative().max(10000),
});

export const PlanExerciseSchema = z.object({
  exerciseId: z.string().uuid(),
  /** Only when you do it with something else than the exercise says */
  equipmentId: z.string().uuid().nullish(),
  orderIndex: z.number().int().min(0).max(1000),
  restTimeSec: z.number().int().min(0).max(3600).optional(),
  notes: text(2000).optional(),
  sets: z.array(PlanSetSchema).max(50),
});

export const CreateWorkoutPlanSchema = z.object({
  /** Chosen by the phone when it is offline, so sending the plan twice makes one plan */
  id: z.string().uuid().optional(),
  title: text(120).min(1),
  description: text(2000).optional(),
  scheduledDate: z.string().datetime({ offset: true }).optional(),
  isRecurring: z.boolean().optional(),
  recurrenceRule: text(200).optional(),
  clientId: z.string().uuid(),
  exercises: z.array(PlanExerciseSchema).max(100),
});

export const UpdateWorkoutPlanSchema = CreateWorkoutPlanSchema.omit({ id: true }).partial();
export type UpdateWorkoutPlanDto = z.infer<typeof UpdateWorkoutPlanSchema>;

export type CreateWorkoutPlanDto = z.infer<typeof CreateWorkoutPlanSchema>;

export const RateTrainerSchema = z.object({ rating: z.number().int().min(1).max(5) });
export const ComplaintSchema = z.object({ complaint: text(5000).min(1) });

export const SendMessageSchema = z
  .object({
    receiverId: z.string().uuid().nullish(),
    groupId: z.string().uuid().nullish(),
    content: text(5000),
    workoutPlanId: z.string().uuid().nullish(),
    uploadId: z.string().uuid().nullish(),
  })
  .refine((m) => Boolean(m.content || m.uploadId), 'write something or choose a file')
  .refine((m) => Boolean(m.receiverId) !== Boolean(m.groupId), 'choose one person or one group');

export type SendMessageDto = z.infer<typeof SendMessageSchema>;

export const ExerciseSchema = z.object({
  name: text(120).min(1),
  description: text(2000).nullish(),
  steps: z.array(text(1000)).max(50).default([]),
  equipmentId: z.string().uuid().nullish(),
});

export const CommentSchema = z.object({ text: text(1000).min(1), parentId: z.string().uuid().nullish() });
export const ReportSchema = z.object({ postId: z.string().uuid().optional(), commentId: z.string().uuid().optional(), reason: text(500).min(1) }).refine((r) => Boolean(r.postId) !== Boolean(r.commentId), 'choose one post or one comment');
export const ChallengeSchema = z
  .object({ userId: z.string().uuid(), exerciseId: z.string().uuid(), goal: z.enum(['MOST_REPS', 'HEAVIEST', 'FASTEST', 'LONGEST']), target: z.number().int().min(1).max(1000).nullish(), days: z.number().int().min(1).max(30).default(7), fair: z.boolean().default(true) })
  .refine((c) => c.goal !== 'FASTEST' || !!c.target, 'choose how many reps');
export const ChallengeResultSchema = z.object({ reps: z.number().int().min(0).max(5000).default(0), weight: z.number().min(0).max(700).default(0), seconds: z.number().min(0).max(21600).default(0) });
