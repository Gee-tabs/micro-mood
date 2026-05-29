export type MoodValue = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface ToneAnalysis {
  energy: number;        // 0-1, overall volume/intensity
  pitchVariation: number; // 0-1, how much pitch changes (expressiveness)
  pace: number;          // words per minute approx
  label: string;         // "Calm", "Energetic", "Expressive", "Steady" etc.
}

export interface VoiceNote {
  audioData: string;     // base64 data URL (webm/mp4)
  duration: number;      // seconds
  transcript: string;
  tone: ToneAnalysis;
}

export interface MoodEntry {
  id: string;
  date: string;          // YYYY-MM-DD
  mood: MoodValue;
  note: string;
  tags: string[];
  voiceNote?: VoiceNote;
  timestamp: number;     // full ms since epoch for time-of-day
}

export interface BlueprintFactor {
  factor: string;
  impact: number;        // percentage e.g. 27 or -18.5
  sampleCount: number;
  avgMood: number;
}

export interface MoodBlueprint {
  factors: BlueprintFactor[];
  insight: string;
  avgMood: number;
  totalEntries: number;
  generatedAt: number;
}

export const MOOD_EMOJIS: { value: MoodValue; emoji: string; label: string; desc: string }[] = [
  { value: 1, emoji: "😢", label: "Low", desc: "Struggling" },
  { value: 2, emoji: "😕", label: "Down", desc: "A bit heavy" },
  { value: 3, emoji: "😐", label: "Neutral", desc: "Steady" },
  { value: 4, emoji: "🙂", label: "Okay", desc: "Fine" },
  { value: 5, emoji: "😊", label: "Good", desc: "Content" },
  { value: 6, emoji: "😄", label: "Great", desc: "Bright" },
  { value: 7, emoji: "✨", label: "Wonderful", desc: "Luminous" },
];

export const CONTEXT_TAGS = [
  "Sleep", "Exercise", "Work", "Social", "Screen Time", "Weather", 
  "Meals", "Meditation", "Family", "Friends", "Travel", "Nature", 
  "Music", "Reading", "Quiet Time"
];

export const KEYWORD_FACTORS = [
  "coffee", "tea", "walk", "run", "gym", "meditat", "yoga", "sleep",
  "tired", "rest", "meeting", "deadline", "friend", "family", "call",
  "rain", "sun", "outdoor", "party", "quiet", "music", "read", "book",
  "drive", "commute", "lunch", "dinner", "morning", "evening"
];