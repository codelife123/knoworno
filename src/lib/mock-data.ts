import type { FaceStats, Person } from '@/types';

/**
 * Phase 2 mock data only. Percentages below are sample UI data, clearly
 * labelled "Sample stats" in the app — real stats come from first attempts
 * by real players (Phase 4), never invented for launch.
 */
export interface MockFace extends Person {
  countryName: string;
  flag: string;
  hint: string;
  initials: string;
  /** Correct name + 2 distractors, in display order. */
  options: [string, string, string];
  stats: FaceStats;
}

export const MOCK_PROFILE = {
  username: 'You',
  countryCode: 'LK',
  countryName: 'Sri Lanka',
  flag: '🇱🇰',
  ageGroup: '18-24',
  streak: 7,
  level: 12,
  title: 'Explorer',
  xp: 2450,
  xpMax: 3000,
  coins: 1250,
  hearts: 3,
} as const;

export const MOCK_FACES: MockFace[] = [
  {
    id: 'hayao-miyazaki', name: 'Hayao Miyazaki', countryCode: 'JP', countryName: 'Japan', flag: '🇯🇵',
    category: 'cinema', imageUrl: null, difficulty: 2, initials: 'HM',
    hint: 'Founded Studio Ghibli, Spirited Away',
    distractors: ['Akira Kurosawa', 'Makoto Shinkai'],
    options: ['Akira Kurosawa', 'Hayao Miyazaki', 'Makoto Shinkai'],
    stats: { faceId: 'hayao-miyazaki', sampleSize: 1240, recognitionRate: 0.72, nameRate: 0.54, faceOnlyRate: 0.18 },
  },
  {
    id: 'naomi-osaka', name: 'Naomi Osaka', countryCode: 'JP', countryName: 'Japan', flag: '🇯🇵',
    category: 'sport', imageUrl: null, difficulty: 1, initials: 'NO',
    hint: '4x Grand Slam champion',
    distractors: ['Rikako Ikee', 'Ayumi Hamasaki'],
    options: ['Naomi Osaka', 'Rikako Ikee', 'Ayumi Hamasaki'],
    stats: { faceId: 'naomi-osaka', sampleSize: 1310, recognitionRate: 0.81, nameRate: 0.68, faceOnlyRate: 0.13 },
  },
  {
    id: 'pele', name: 'Pelé', countryCode: 'BR', countryName: 'Brazil', flag: '🇧🇷',
    category: 'sport', imageUrl: null, difficulty: 1, initials: 'PE',
    hint: '3x World Cup winner, 1,281 goals',
    distractors: ['Neymar', 'Ronaldinho'],
    options: ['Neymar', 'Ronaldinho', 'Pelé'],
    stats: { faceId: 'pele', sampleSize: 2080, recognitionRate: 0.94, nameRate: 0.88, faceOnlyRate: 0.06 },
  },
  {
    id: 'cleopatra', name: 'Cleopatra', countryCode: 'EG', countryName: 'Egypt', flag: '🇪🇬',
    category: 'public-life', imageUrl: null, difficulty: 3, initials: 'CL',
    hint: 'Last active ruler of the Ptolemaic Kingdom',
    distractors: ['Nefertiti', 'Hatshepsut'],
    options: ['Nefertiti', 'Cleopatra', 'Hatshepsut'],
    stats: { faceId: 'cleopatra', sampleSize: 960, recognitionRate: 0.58, nameRate: 0.41, faceOnlyRate: 0.17 },
  },
  {
    id: 'marie-curie', name: 'Marie Curie', countryCode: 'FR', countryName: 'France', flag: '🇫🇷',
    category: 'other', imageUrl: null, difficulty: 2, initials: 'MC',
    hint: 'Two Nobel Prizes, polonium',
    distractors: ['Simone de Beauvoir', 'Coco Chanel'],
    options: ['Marie Curie', 'Simone de Beauvoir', 'Coco Chanel'],
    stats: { faceId: 'marie-curie', sampleSize: 1420, recognitionRate: 0.77, nameRate: 0.63, faceOnlyRate: 0.14 },
  },
  {
    id: 'beyonce', name: 'Beyoncé', countryCode: 'US', countryName: 'USA', flag: '🇺🇸',
    category: 'music', imageUrl: null, difficulty: 1, initials: 'BE',
    hint: "Destiny's Child, 32 Grammys",
    distractors: ['Rihanna', 'Taylor Swift'],
    options: ['Rihanna', 'Beyoncé', 'Taylor Swift'],
    stats: { faceId: 'beyonce', sampleSize: 2310, recognitionRate: 0.97, nameRate: 0.93, faceOnlyRate: 0.04 },
  },
  {
    id: 'leonardo-da-vinci', name: 'Leonardo da Vinci', countryCode: 'IT', countryName: 'Italy', flag: '🇮🇹',
    category: 'other', imageUrl: null, difficulty: 2, initials: 'LD',
    hint: 'Mona Lisa, Vitruvian Man',
    distractors: ['Michelangelo', 'Raphael'],
    options: ['Michelangelo', 'Raphael', 'Leonardo da Vinci'],
    stats: { faceId: 'leonardo-da-vinci', sampleSize: 1680, recognitionRate: 0.84, nameRate: 0.71, faceOnlyRate: 0.13 },
  },
  {
    id: 'wangari-maathai', name: 'Wangari Maathai', countryCode: 'KE', countryName: 'Kenya', flag: '🇰🇪',
    category: 'public-life', imageUrl: null, difficulty: 3, initials: 'WM',
    hint: 'Nobel Peace Prize, Green Belt Movement',
    distractors: ["Lupita Nyong'o", 'Eliud Kipchoge'],
    options: ['Wangari Maathai', "Lupita Nyong'o", 'Eliud Kipchoge'],
    stats: { faceId: 'wangari-maathai', sampleSize: 870, recognitionRate: 0.49, nameRate: 0.33, faceOnlyRate: 0.16 },
  },
  {
    id: 'frida-kahlo', name: 'Frida Kahlo', countryCode: 'MX', countryName: 'Mexico', flag: '🇲🇽',
    category: 'other', imageUrl: null, difficulty: 2, initials: 'FK',
    hint: 'Self-portraits, Casa Azul',
    distractors: ['Salma Hayek', 'Diego Rivera'],
    options: ['Salma Hayek', 'Frida Kahlo', 'Diego Rivera'],
    stats: { faceId: 'frida-kahlo', sampleSize: 1190, recognitionRate: 0.79, nameRate: 0.62, faceOnlyRate: 0.17 },
  },
  {
    id: 'ar-rahman', name: 'A.R. Rahman', countryCode: 'IN', countryName: 'India', flag: '🇮🇳',
    category: 'music', imageUrl: null, difficulty: 2, initials: 'AR',
    hint: 'Slumdog Millionaire Oscar winner',
    distractors: ['Zakir Hussain', 'Ravi Shankar'],
    options: ['Zakir Hussain', 'Ravi Shankar', 'A.R. Rahman'],
    stats: { faceId: 'ar-rahman', sampleSize: 1040, recognitionRate: 0.69, nameRate: 0.55, faceOnlyRate: 0.14 },
  },
];

export interface CountryPack {
  code: string;
  name: string;
  flag: string;
  faces: number;
  progress: number; // 0-1, mock
  home?: boolean;
  locked?: boolean;
}

export const COUNTRY_PACKS: CountryPack[] = [
  { code: 'LK', name: 'Sri Lanka', flag: '🇱🇰', faces: 15, progress: 0.4, home: true },
  { code: 'JP', name: 'Japan', flag: '🇯🇵', faces: 15, progress: 0.72 },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷', faces: 15, progress: 0.45 },
  { code: 'IT', name: 'Italy', flag: '🇮🇹', faces: 15, progress: 0.18 },
  { code: 'EG', name: 'Egypt', flag: '🇪🇬', faces: 15, progress: 0.9 },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽', faces: 15, progress: 0.33 },
  { code: 'FR', name: 'France', flag: '🇫🇷', faces: 15, progress: 0.61 },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪', faces: 15, progress: 0.12, locked: true },
];

export interface LeaderboardEntry {
  rank: number;
  name: string;
  xp: number;
  flag: string;
  initials: string;
  me?: boolean;
}

export const LEADERBOARDS: Record<'weekly' | 'friends' | 'country', LeaderboardEntry[]> = {
  weekly: [
    { rank: 1, name: 'Maya K.', xp: 6120, flag: '🇯🇵', initials: 'MK' },
    { rank: 2, name: 'Diego R.', xp: 5840, flag: '🇧🇷', initials: 'DR' },
    { rank: 3, name: 'Aisha N.', xp: 5510, flag: '🇰🇪', initials: 'AN' },
    { rank: 4, name: 'Sofia M.', xp: 5420, flag: '🇪🇸', initials: 'SM' },
    { rank: 5, name: 'You', xp: 4780, flag: '🇱🇰', initials: 'YO', me: true },
    { rank: 6, name: 'Kenji T.', xp: 4610, flag: '🇯🇵', initials: 'KT' },
    { rank: 7, name: 'Amara O.', xp: 4390, flag: '🇰🇪', initials: 'AO' },
    { rank: 8, name: 'Luis R.', xp: 4120, flag: '🇲🇽', initials: 'LR' },
  ],
  friends: [
    { rank: 1, name: 'Nimal P.', xp: 4980, flag: '🇱🇰', initials: 'NP' },
    { rank: 2, name: 'You', xp: 4780, flag: '🇱🇰', initials: 'YO', me: true },
    { rank: 3, name: 'Sanduni R.', xp: 4310, flag: '🇱🇰', initials: 'SR' },
    { rank: 4, name: 'Kasun D.', xp: 4020, flag: '🇱🇰', initials: 'KD' },
    { rank: 5, name: 'Tharindu S.', xp: 3650, flag: '🇱🇰', initials: 'TS' },
  ],
  country: [
    { rank: 1, name: 'Chamari W.', xp: 7010, flag: '🇱🇰', initials: 'CW' },
    { rank: 2, name: 'Ruwan F.', xp: 6640, flag: '🇱🇰', initials: 'RF' },
    { rank: 3, name: 'Nimal P.', xp: 4980, flag: '🇱🇰', initials: 'NP' },
    { rank: 4, name: 'You', xp: 4780, flag: '🇱🇰', initials: 'YO', me: true },
    { rank: 5, name: 'Sanduni R.', xp: 4310, flag: '🇱🇰', initials: 'SR' },
    { rank: 6, name: 'Kasun D.', xp: 4020, flag: '🇱🇰', initials: 'KD' },
  ],
};

export const COIN_PACKS = [
  { coins: 300, price: '$0.99', best: false },
  { coins: 800, price: '$1.99', best: false },
  { coins: 2000, price: '$4.99', best: true },
  { coins: 5500, price: '$9.99', best: false },
] as const;
