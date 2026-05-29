"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { MoodEntry, MoodValue, MoodBlueprint, VoiceNote, CONTEXT_TAGS } from "@/lib/types";
import { STORAGE_KEY, getTodayKey, calculateStreak, computeMoodBlueprint, getStreakMessage } from "@/lib/mood-utils";

interface MoodStore {
  entries: MoodEntry[];
  isLoaded: boolean;
  todayEntry: MoodEntry | null;
  streak: { current: number; longest: number };
  streakMessage: string;
  blueprint: MoodBlueprint | null;
  addOrUpdateEntry: (entry: Omit<MoodEntry, "id" | "timestamp"> & { id?: string }) => void;
  deleteEntry: (id: string) => void;
  getEntryForDate: (date: string) => MoodEntry | null;
  exportJSON: () => void;
  exportCSV: () => void;
  importData: (json: string) => boolean;
  clearAllData: () => void;
  refreshBlueprint: () => void;
}

export function useMoodStore(): MoodStore {
  const [entries, setEntries] = useState<MoodEntry[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: MoodEntry[] = JSON.parse(raw);
        setEntries(parsed);
      }
    } catch (e) {
      console.warn("Failed to load mood entries", e);
    }
    setIsLoaded(true);
  }, []);

  // Persist on change
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (e) {
      console.warn("Failed to save mood entries", e);
    }
  }, [entries, isLoaded]);

  const todayKey = getTodayKey();

  const todayEntry = useMemo(() => {
    return entries.find(e => e.date === todayKey) || null;
  }, [entries, todayKey]);

  const streak = useMemo(() => calculateStreak(entries), [entries]);
  const streakMessage = useMemo(() => getStreakMessage(streak.current), [streak.current]);

  const blueprint = useMemo(() => computeMoodBlueprint(entries), [entries]);

  const addOrUpdateEntry = useCallback((partial: Omit<MoodEntry, "id" | "timestamp"> & { id?: string }) => {
    setEntries(prev => {
      const now = Date.now();
      const dateKey = partial.date;

      // If updating existing by date or id
      const existingIndex = prev.findIndex(e => 
        (partial.id && e.id === partial.id) || (!partial.id && e.date === dateKey)
      );

      const fullEntry: MoodEntry = {
        id: partial.id || (existingIndex >= 0 ? prev[existingIndex].id : `mood-${now}-${Math.random().toString(36).slice(2, 9)}`),
        date: dateKey,
        mood: partial.mood,
        note: partial.note ?? "",
        tags: partial.tags ?? [],
        voiceNote: partial.voiceNote,
        timestamp: (partial as any).timestamp ?? (existingIndex >= 0 ? prev[existingIndex].timestamp : now),
      };

      if (existingIndex >= 0) {
        const copy = [...prev];
        copy[existingIndex] = fullEntry;
        return copy;
      }
      return [...prev, fullEntry].sort((a, b) => b.timestamp - a.timestamp);
    });
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setEntries(prev => prev.filter(e => e.id !== id));
  }, []);

  const getEntryForDate = useCallback((date: string): MoodEntry | null => {
    return entries.find(e => e.date === date) || null;
  }, [entries]);

  const refreshBlueprint = useCallback(() => {
    // Blueprint is derived via useMemo, this is a no-op but kept for explicit "refresh" UX
  }, []);

  const exportJSON = useCallback(() => {
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: entries,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `micro-mood-export-${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [entries]);

  const exportCSV = useCallback(async () => {
    const { generateCSV } = await import("@/lib/mood-utils");
    const csv = generateCSV(entries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `micro-mood-${getTodayKey()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [entries]);

  const importData = useCallback((json: string): boolean => {
    try {
      const parsed = JSON.parse(json);
      const incoming: MoodEntry[] = Array.isArray(parsed) ? parsed : (parsed.entries || []);
      if (!Array.isArray(incoming) || incoming.length === 0) return false;

      // Merge strategy: keep newest by date, avoid exact dupes
      setEntries(prev => {
        const map = new Map(prev.map(e => [e.date, e]));
        incoming.forEach(e => {
          if (!map.has(e.date) || (e.timestamp > (map.get(e.date)?.timestamp || 0))) {
            map.set(e.date, e);
          }
        });
        return Array.from(map.values()).sort((a, b) => b.timestamp - a.timestamp);
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const clearAllData = useCallback(() => {
    setEntries([]);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return {
    entries,
    isLoaded,
    todayEntry,
    streak,
    streakMessage,
    blueprint,
    addOrUpdateEntry,
    deleteEntry,
    getEntryForDate,
    exportJSON,
    exportCSV,
    importData,
    clearAllData,
    refreshBlueprint,
  };
}
