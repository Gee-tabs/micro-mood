import { format, subDays, startOfDay, eachDayOfInterval, getDay, getHours, parseISO, differenceInDays } from "date-fns";
import { MoodEntry, MoodValue, MoodBlueprint, BlueprintFactor, ToneAnalysis, KEYWORD_FACTORS, MOOD_EMOJIS } from "./types";

export const STORAGE_KEY = "micromood-entries";
export const THEME_KEY = "micromood-theme";

// Mood color scale - soft, calming palette (low to high)
export const MOOD_COLORS: Record<MoodValue, string> = {
  1: "#9aa8b8",
  2: "#9fb3a8",
  3: "#b0b89e",
  4: "#c3b88f",
  5: "#d4b87e",
  6: "#e0ae6b",
  7: "#e8a05a",
};

export function getMoodColor(mood: MoodValue): string {
  return MOOD_COLORS[mood];
}

export function getMoodLabel(mood: MoodValue): string {
  return MOOD_EMOJIS.find(m => m.value === mood)?.label || "";
}

export function getTodayKey(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "Unknown date";
  const d = parseISO(dateStr);
  if (isNaN(d.getTime())) return "Invalid date";
  return format(d, "EEEE, MMM d");
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return "Unknown date";
  const d = parseISO(dateStr);
  if (isNaN(d.getTime())) return "Invalid date";
  return format(d, "MMM d");
}

export function getTimeOfDay(hour: number): string {
  if (hour >= 5 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 17) return "Afternoon";
  if (hour >= 17 && hour < 22) return "Evening";
  return "Night";
}

// Calculate current streak (consecutive days ending today or yesterday)
export function calculateStreak(entries: MoodEntry[]): { current: number; longest: number } {
  if (entries.length === 0) return { current: 0, longest: 0 };

  const sorted = [...entries].sort((a, b) => b.timestamp - a.timestamp);
  const uniqueDates = Array.from(new Set(sorted.map(e => e.date))).sort().reverse();

  if (uniqueDates.length === 0) return { current: 0, longest: 0 };

  const today = getTodayKey();
  const yesterday = format(subDays(new Date(), 1), "yyyy-MM-dd");

  let current = 0;
  let longest = 0;
  let running = 0;

  const dateSet = new Set(uniqueDates);

  // Current streak
  let checkDate = today;
  while (dateSet.has(checkDate)) {
    current++;
    checkDate = format(subDays(parseISO(checkDate), 1), "yyyy-MM-dd");
  }
  // If no entry today, check if streak ended yesterday
  if (current === 0 && dateSet.has(yesterday)) {
    checkDate = yesterday;
    while (dateSet.has(checkDate)) {
      current++;
      checkDate = format(subDays(parseISO(checkDate), 1), "yyyy-MM-dd");
    }
  }

  // Longest streak
  let prev: string | null = null;
  for (const d of [...uniqueDates].sort()) {
    if (prev) {
      const diff = differenceInDays(parseISO(d), parseISO(prev));
      if (diff === 1) {
        running++;
      } else {
        longest = Math.max(longest, running);
        running = 1;
      }
    } else {
      running = 1;
    }
    prev = d;
  }
  longest = Math.max(longest, running);

  return { current, longest };
}

// Simple text sentiment from note + transcript (-1 to +1)
function computeTextSentiment(text: string): number {
  if (!text) return 0;
  const t = text.toLowerCase();
  const positive = ["good", "great", "happy", "love", "joy", "calm", "peace", "grateful", "thank", "beautiful", "wonderful", "excited", "relax", "rested", "hope", "proud", "amazing"];
  const negative = ["bad", "sad", "tired", "stressed", "anxious", "angry", "worried", "overwhelm", "exhaust", "lonely", "hard", "difficult", "frustrat", "down", "sick"];
  let score = 0;
  positive.forEach(w => { if (t.includes(w)) score += 0.6; });
  negative.forEach(w => { if (t.includes(w)) score -= 0.65; });
  return Math.max(-1, Math.min(1, score));
}

// Analyze audio buffer for tone features (simple but effective)
export async function analyzeAudioTone(audioDataUrl: string, durationSec: number, transcript: string): Promise<ToneAnalysis> {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const response = await fetch(audioDataUrl);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;

    // Energy (RMS)
    let sumSquares = 0;
    for (let i = 0; i < channelData.length; i++) {
      sumSquares += channelData[i] * channelData[i];
    }
    const rms = Math.sqrt(sumSquares / channelData.length);
    const energy = Math.min(1, rms * 8); // scale to ~0-1

    // Pitch variation via zero crossings in windows + simple autocorrelation
    const windowSize = Math.floor(sampleRate * 0.08); // 80ms windows
    const pitches: number[] = [];
    for (let start = 0; start < channelData.length - windowSize; start += Math.floor(windowSize * 0.6)) {
      const slice = channelData.slice(start, start + windowSize);
      // Zero crossing rate as rough pitch proxy
      let crossings = 0;
      for (let i = 1; i < slice.length; i++) {
        if ((slice[i] >= 0 && slice[i - 1] < 0) || (slice[i] < 0 && slice[i - 1] >= 0)) crossings++;
      }
      const zcr = crossings / (windowSize / sampleRate);
      if (zcr > 40 && zcr < 600) pitches.push(zcr);
    }
    let pitchVariation = 0;
    if (pitches.length > 3) {
      const mean = pitches.reduce((a, b) => a + b, 0) / pitches.length;
      const variance = pitches.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / pitches.length;
      pitchVariation = Math.min(1, Math.sqrt(variance) / 120);
    }

    // Pace from transcript or rough syllables estimate
    const words = transcript.trim() ? transcript.trim().split(/\s+/).length : Math.floor(durationSec / 0.6);
    const pace = durationSec > 1 ? Math.min(220, Math.round((words / durationSec) * 60)) : 0;

    // Label synthesis - calming language
    let label = "Steady";
    if (energy > 0.65 && pitchVariation > 0.55) label = "Energetic & expressive";
    else if (energy > 0.55) label = "Lively";
    else if (pitchVariation > 0.6) label = "Expressive";
    else if (energy < 0.28 && pitchVariation < 0.35) label = "Calm & grounded";
    else if (pace > 130) label = "Fast-paced";
    else if (pace > 0 && pace < 75) label = "Slow & thoughtful";

    audioContext.close();
    return {
      energy: Math.round(energy * 100) / 100,
      pitchVariation: Math.round(pitchVariation * 100) / 100,
      pace,
      label,
    };
  } catch (e) {
    // Fallback if audio decode fails (Safari quirks etc)
    const words = transcript.trim().split(/\s+/).length;
    const pace = durationSec > 0 ? Math.min(200, Math.round((words / durationSec) * 60)) : 95;
    return {
      energy: 0.45,
      pitchVariation: 0.4,
      pace,
      label: "Reflective",
    };
  }
}

// Build or refresh the Mood Blueprint
export function computeMoodBlueprint(entries: MoodEntry[]): MoodBlueprint | null {
  if (entries.length < 10) return null;

  const moods = entries.map(e => e.mood);
  const avgMood = moods.reduce((a, b) => a + b, 0) / moods.length;

  const factors: BlueprintFactor[] = [];

  // 1. By weekday
  const byWeekday: Record<string, MoodValue[]> = {};
  entries.forEach(e => {
    const dayName = format(parseISO(e.date), "EEEE");
    if (!byWeekday[dayName]) byWeekday[dayName] = [];
    byWeekday[dayName].push(e.mood);
  });
  Object.entries(byWeekday).forEach(([day, ms]) => {
    if (ms.length >= 3) {
      const a = ms.reduce((x, y) => x + y, 0) / ms.length;
      factors.push({
        factor: day + "s",
        impact: Math.round(((a - avgMood) / avgMood) * 1000) / 10,
        sampleCount: ms.length,
        avgMood: Math.round(a * 10) / 10,
      });
    }
  });

  // 2. By time of day
  const byTime: Record<string, MoodValue[]> = {};
  entries.forEach(e => {
    const tod = getTimeOfDay(new Date(e.timestamp).getHours());
    if (!byTime[tod]) byTime[tod] = [];
    byTime[tod].push(e.mood);
  });
  Object.entries(byTime).forEach(([tod, ms]) => {
    if (ms.length >= 3) {
      const a = ms.reduce((x, y) => x + y, 0) / ms.length;
      factors.push({
        factor: tod + "s",
        impact: Math.round(((a - avgMood) / avgMood) * 1000) / 10,
        sampleCount: ms.length,
        avgMood: Math.round(a * 10) / 10,
      });
    }
  });

  // 3. By tags
  const tagMap: Record<string, MoodValue[]> = {};
  entries.forEach(e => {
    e.tags.forEach(tag => {
      if (!tagMap[tag]) tagMap[tag] = [];
      tagMap[tag].push(e.mood);
    });
  });
  Object.entries(tagMap).forEach(([tag, ms]) => {
    if (ms.length >= 3) {
      const a = ms.reduce((x, y) => x + y, 0) / ms.length;
      factors.push({
        factor: tag,
        impact: Math.round(((a - avgMood) / avgMood) * 1000) / 10,
        sampleCount: ms.length,
        avgMood: Math.round(a * 10) / 10,
      });
    }
  });

  // 4. Keyword factors from notes + transcripts
  const keywordMap: Record<string, MoodValue[]> = {};
  entries.forEach(e => {
    const combined = (e.note + " " + (e.voiceNote?.transcript || "")).toLowerCase();
    KEYWORD_FACTORS.forEach(kw => {
      if (combined.includes(kw)) {
        if (!keywordMap[kw]) keywordMap[kw] = [];
        keywordMap[kw].push(e.mood);
      }
    });
  });
  Object.entries(keywordMap).forEach(([kw, ms]) => {
    if (ms.length >= 3) {
      const a = ms.reduce((x, y) => x + y, 0) / ms.length;
      const pretty = kw.charAt(0).toUpperCase() + kw.slice(1);
      factors.push({
        factor: pretty,
        impact: Math.round(((a - avgMood) / avgMood) * 1000) / 10,
        sampleCount: ms.length,
        avgMood: Math.round(a * 10) / 10,
      });
    }
  });

  // Dedupe + sort by absolute impact
  const unique = new Map<string, BlueprintFactor>();
  factors.forEach(f => {
    const existing = unique.get(f.factor);
    if (!existing || f.sampleCount > existing.sampleCount) {
      unique.set(f.factor, f);
    }
  });
  const sortedFactors = Array.from(unique.values())
    .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    .slice(0, 12);

  // Generate one clear actionable insight (prefer strong positive)
  let insight = "Keep showing up for yourself — your patterns are starting to tell a beautiful story.";
  const positive = sortedFactors.filter(f => f.impact > 4).sort((a, b) => b.impact - a.impact)[0];
  const negative = sortedFactors.filter(f => f.impact < -4).sort((a, b) => a.impact - b.impact)[0];

  if (positive) {
    const verb = positive.factor.toLowerCase().includes("exercise") || positive.factor.toLowerCase().includes("walk") ? "move your body" :
                 positive.factor.toLowerCase().includes("morning") ? "protect your mornings" :
                 positive.factor.toLowerCase().includes("social") || positive.factor.toLowerCase().includes("friend") ? "connect with others" :
                 "lean into " + positive.factor.toLowerCase();
    insight = `Your mood rises ${positive.impact > 0 ? "+" : ""}${positive.impact}% with ${positive.factor}. Try to ${verb} more often.`;
  } else if (negative) {
    insight = `${negative.factor} days tend to be ${negative.impact}% lower. A small ritual (tea, 3 deep breaths, short walk) before or during may soften it.`;
  }

  return {
    factors: sortedFactors,
    insight,
    avgMood: Math.round(avgMood * 10) / 10,
    totalEntries: entries.length,
    generatedAt: Date.now(),
  };
}

// Generate CSV
export function generateCSV(entries: MoodEntry[]): string {
  const headers = ["date", "mood", "mood_label", "note", "tags", "has_voice", "voice_duration", "transcript", "voice_energy", "voice_pace"];
  const rows = entries
    .sort((a, b) => b.timestamp - a.timestamp)
    .map(e => [
      e.date,
      e.mood,
      getMoodLabel(e.mood),
      `"${(e.note || "").replace(/"/g, '""')}"`,
      `"${e.tags.join("; ")}"`,
      e.voiceNote ? "yes" : "no",
      e.voiceNote ? e.voiceNote.duration : "",
      e.voiceNote ? `"${(e.voiceNote.transcript || "").replace(/"/g, '""')}"` : "",
      e.voiceNote ? e.voiceNote.tone.energy : "",
      e.voiceNote ? e.voiceNote.tone.pace : "",
    ]);
  return [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
}

// Gentle encouragement messages
export function getStreakMessage(streak: number): string {
  if (streak === 0) return "Every check-in is a quiet act of self-kindness.";
  if (streak === 1) return "A beautiful start. One day at a time.";
  if (streak === 2) return "Two days in a row. You're building something gentle.";
  if (streak === 3) return "Three days. Your presence is becoming a habit.";
  if (streak <= 6) return `${streak} days strong. You're showing up beautifully.`;
  if (streak <= 13) return `${streak} days. This rhythm suits you.`;
  return `${streak} days of showing up for yourself. Remarkable.`;
}