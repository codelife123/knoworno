export type AgeGroup = '13-17' | '18-24' | '25-34' | '35-44' | '45+';

export interface UserProfile {
  id: string;
  username: string | null;
  avatarUrl: string | null;
  /** ISO country code confirmed during onboarding, e.g. "LK". */
  countryCode: string | null;
  ageGroup: AgeGroup | null;
  xp: number;
  coins: number;
  hearts: number;
  streak: number;
  level: number;
}

export type PersonCategory =
  | 'sport'
  | 'cinema'
  | 'music'
  | 'creators'
  | 'public-life'
  | 'other';

export interface Person {
  id: string;
  name: string;
  /** ISO country code for the country pack this face belongs to. */
  countryCode: string;
  category: PersonCategory;
  imageUrl: string | null;
  difficulty: 1 | 2 | 3;
  /** Two wrong names shown alongside the correct name after a Yes. */
  distractors: [string, string];
}

/** Alias matching the face-card language used in the spec. */
export type Face = Person;

export interface FaceStats {
  faceId: string;
  /** First attempts only; repeats do not count toward these rates. */
  sampleSize: number;
  /** Share of players who said Yes (recognize by picture), 0-1. */
  recognitionRate: number;
  /** Share of players who said Yes and picked the correct name, 0-1. */
  nameRate: number;
  /** Share of players who said Yes but picked the wrong name, 0-1. */
  faceOnlyRate: number;
}

export type AttemptOutcome = 'yes-correct' | 'yes-wrong' | 'no';

export interface FaceAttempt {
  faceId: string;
  claimedKnow: boolean;
  pickedName: string | null;
  outcome: AttemptOutcome;
  /** Only a player's first attempt at a face counts toward FaceStats. */
  isFirstAttempt: boolean;
  attemptedAt: string;
}
