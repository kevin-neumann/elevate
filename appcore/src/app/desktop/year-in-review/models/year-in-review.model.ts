import { ElevateSport } from "@elevate/shared/enums/elevate-sport.enum";

export interface YirTotals {
  count: number;
  distance: number; // meters
  movingTime: number; // seconds
  elevationGain: number; // meters
  calories: number; // kcal
}

export interface YirSportSummary extends YirTotals {
  type: ElevateSport;
  share: number; // 0..1 share of total moving time
}

export interface YirMonthSummary extends YirTotals {
  month: number; // 0..11
}

export interface YirDay {
  date: string; // YYYY-MM-DD
  dayOfYear: number; // 0 based
  weekday: number; // 0 = Monday ... 6 = Sunday
  week: number; // column index in calendar grid
  count: number;
  movingTime: number;
  distance: number;
  level: number; // 0..4 intensity bucket for heatmap
}

export interface YirStreak {
  length: number;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
}

export interface YirRecord {
  key: string;
  label: string;
  icon: string;
  value: number;
  unit: YirUnit;
  activityId: number | string;
  activityName: string;
  activityType: ElevateSport;
  date: string; // ISO
}

export enum YirUnit {
  DISTANCE = "distance",
  ELEVATION = "elevation",
  DURATION = "duration",
  SPEED = "speed",
  WATTS = "watts",
  BPM = "bpm",
  SCORE = "score"
}

export interface YirDeltas {
  previousYear: number;
  count: number | null; // ratio change e.g. 0.12 = +12%
  distance: number | null;
  movingTime: number | null;
  elevationGain: number | null;
}

export interface YirZoneTime {
  zone: number; // 1 based
  seconds: number;
  share: number;
}

export interface YirFunFact {
  icon: string;
  value: number;
  label: string;
  detail: string;
}

export interface YirSplit {
  indoorCount: number;
  outdoorCount: number;
  indoorTime: number;
  outdoorTime: number;
  commuteCount: number;
  commuteDistance: number;
}

export interface YirDevice {
  name: string;
  count: number;
}

export enum YirChronotype {
  EARLY_BIRD = "Early Bird",
  LUNCH_BREAKER = "Lunch Breaker",
  AFTERNOON_ACHIEVER = "Afternoon Achiever",
  NIGHT_OWL = "Night Owl"
}

export interface YirPeakFitness {
  ctl: number;
  date: string; // YYYY-MM-DD
  startCtl: number;
  endCtl: number;
}

export interface YearInReviewStats {
  year: number;
  sport: ElevateSport | null;
  totals: YirTotals;
  activeDays: number;
  restDays: number;
  daysInYear: number;
  deltas: YirDeltas | null;
  sports: YirSportSummary[];
  months: YirMonthSummary[];
  bestMonth: YirMonthSummary | null;
  days: YirDay[];
  weeksInGrid: number;
  busiestDay: YirDay | null;
  longestDayStreak: YirStreak | null;
  longestWeekStreak: number;
  hours: number[]; // 24 activity counts by start hour
  weekdays: number[]; // 7 activity counts, Monday first
  favoriteWeekday: number | null; // 0 = Monday
  favoriteHour: number | null;
  chronotype: YirChronotype | null;
  records: YirRecord[];
  zones: YirZoneTime[];
  split: YirSplit;
  devices: YirDevice[];
  locations: [number, number][]; // [lat, lng]
  funFacts: YirFunFact[];
}
