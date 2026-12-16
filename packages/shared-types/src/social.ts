import type { ChallengeGoal, DayFact } from './effort';

/** What the server sends about people. Both apps read the same shapes. Times are ISO text. */
export interface PersonCard { id: string; fullName: string; username: string; avatar: string | null; role: string; isPublic?: boolean }
export type FollowStatus = 'PENDING' | 'ACCEPTED' | null;
export interface FoundPerson extends PersonCard { following: FollowStatus }
export interface Profile {
  person: PersonCard & { isPublic: boolean; bio: string | null };
  /** Null: not for you, the profile is private */
  counts: { followers: number; following: number; workouts: number | null; posts: number | null };
  relation: { self: boolean; following: FollowStatus; followsMe: FollowStatus; blocked: boolean; restricted: boolean; coaching: boolean; canSee: boolean; canMessage: boolean; canFollow: boolean };
  /** Only on your own profile */
  own: { streak: number; days: DayFact[]; lifts: { weight: number; reps: number | null; achievedAt: string; exercise: { id: string; name: string } }[] } | null;
}

/** The numbers of a finished workout, as they were on that day. */
export interface WorkoutFacts {
  title: string;
  minutes: number;
  workSec: number;
  restSec: number;
  volume: number;
  calories: number;
  points: number;
  sets: number;
  reps: number;
  exercises: { name: string; sets: number; reps: number | null; weight: number | null; seconds: number | null }[];
  muscles: { id: string; name: string; map: string[]; sets: number }[];
  strongest: { name: string; weight: number; reps: number; oneRepMax: number } | null;
  /** Strongest lift compared to body weight. Null unless the person shows it. */
  relative: number | null;
  records: { name: string; weight: number; reps: number; before: number }[];
  since: { at: string; volume: number } | null;
  cover: { image?: { url: string; small: string } | null; move?: string | null; equipment?: string | null };
}
export interface PostView { id: string; createdAt: string; person: PersonCard; mine: boolean; liked: boolean; likes: number; comments: number; facts: WorkoutFacts }
/** Posts on one page of a profile */
export const ALBUM_PAGE = 6;
export interface CommentView { id: string; text: string; parentId: string | null; createdAt: string; user: PersonCard; canDelete: boolean; replies?: CommentView[] }
export interface PostPage extends PostView { canComment: boolean; thread: CommentView[] }

export interface BoardRow { id: string; fullName: string; username: string; avatar: string | null; points: number; minutes: number; workouts: number; place: number; me: boolean }
export interface Board { rows: BoardRow[]; joined: boolean; own: { gender: 'WOMAN' | 'MAN' | null; age: string | null } }

export interface ChallengeResult { reps: number; weight: number; seconds: number; score: number; at: string }
export interface ChallengeView {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'FINISHED';
  goal: ChallengeGoal;
  target: number | null;
  fair: boolean;
  endsAt: string;
  createdAt: string;
  iAsked: boolean;
  other: PersonCard;
  exercise: { id: string; name: string; move: string | null; image: { url: string; small: string } | null; category: string; measure: string; equipment: { slug: string | null; name: string } | null };
  mine: ChallengeResult | null;
  theirs: ChallengeResult | null;
  theyDid: boolean;
  won: 'me' | 'them' | 'equal' | null;
}
/** "20 reps", "60 kg × 3" or "1:12" */
export const resultText = (goal: ChallengeGoal, r: { reps: number; weight: number; seconds: number }) => {
  const time = `${Math.floor(r.seconds / 60)}:${String(Math.round(r.seconds % 60)).padStart(2, '0')}`;
  if (goal === 'LONGEST') return time;
  if (goal === 'HEAVIEST') return `${r.weight} kg × ${r.reps}`;
  return `${r.reps} reps${r.weight ? ` with ${r.weight} kg` : ''}${goal === 'FASTEST' ? ` in ${time}` : ''}`;
};
