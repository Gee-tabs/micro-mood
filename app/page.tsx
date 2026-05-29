"use client";

import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Calendar as CalendarIcon, BarChart3, History, Home, Sun, Moon, 
  Download, Upload, Trash2, Edit2, Plus, ChevronLeft, ChevronRight 
} from "lucide-react";
import { format, subMonths, addMonths, startOfMonth, endOfMonth, eachDayOfInterval, getDay, subDays, addDays } from "date-fns";
import { toast } from "sonner";

// Components
import MoodSelector from "@/components/MoodSelector";
import TagSelector from "@/components/TagSelector";
import VoiceRecorder from "@/components/VoiceRecorder";
import EntryCard from "@/components/EntryCard";

// Hooks & Utils
import { useMoodStore } from "@/hooks/useMoodStore";
import { 
  MOOD_EMOJIS, MoodValue, MoodEntry, VoiceNote 
} from "@/lib/types";
import { 
  getTodayKey, getMoodColor, formatShortDate, MOOD_COLORS, 
  generateCSV 
} from "@/lib/mood-utils";

// UI
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  ResponsiveContainer, ReferenceLine, PieChart, Pie, Cell, LineChart, Line 
} from "recharts";

// Types
type View = "today" | "calendar" | "blueprint" | "insights";

const MOOD_COLOR_ARRAY = Object.values(MOOD_COLORS);

export default function MicroMood() {
  const {
    entries, isLoaded, todayEntry, streak, streakMessage, blueprint,
    addOrUpdateEntry, deleteEntry, getEntryForDate,
    exportJSON, exportCSV, importData, clearAllData
  } = useMoodStore();

  // UI State
  const [activeView, setActiveView] = useState<View>("today");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [isLogDialogOpen, setIsLogDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MoodEntry | null>(null);
  const [selectedDateForLog, setSelectedDateForLog] = useState<string | null>(null);

  // Log form state
  const [logMood, setLogMood] = useState<MoodValue>(5);
  const [logNote, setLogNote] = useState("");
  const [logTags, setLogTags] = useState<string[]>([]);
  const [logVoice, setLogVoice] = useState<VoiceNote | undefined>(undefined);

  // Calendar state
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [heatmapDays] = useState(84);

  // Insights / History filters
  const [historyFilter, setHistoryFilter] = useState<"all" | "month">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Theme handling (calming palette already in globals.css)
  React.useEffect(() => {
    const saved = localStorage.getItem("micromood-theme") as "light" | "dark" | null;
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = saved || (prefersDark ? "dark" : "light");
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("micromood-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  // Derived
  const totalEntries = entries.length;
  const hasEnoughForBlueprint = totalEntries >= 10;

  const filteredHistory = useMemo(() => {
    let result = [...entries].sort((a, b) => b.timestamp - a.timestamp);

    if (historyFilter === "month") {
      const now = new Date();
      const monthStart = startOfMonth(now).getTime();
      result = result.filter(e => e.timestamp >= monthStart);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(e =>
        e.note.toLowerCase().includes(q) ||
        e.tags.some(t => t.toLowerCase().includes(q)) ||
        (e.voiceNote?.transcript || "").toLowerCase().includes(q)
      );
    }
    return result;
  }, [entries, historyFilter, searchQuery]);

  // Monthly stats for Insights
  const monthlyStats = useMemo(() => {
    const now = new Date();
    const monthStart = startOfMonth(now).getTime();
    const monthEntries = entries.filter(e => e.timestamp >= monthStart);
    if (monthEntries.length === 0) return null;

    const avg = monthEntries.reduce((s, e) => s + e.mood, 0) / monthEntries.length;
    const best = [...monthEntries].sort((a, b) => b.mood - a.mood)[0] || monthEntries[0];
    const worst = [...monthEntries].sort((a, b) => a.mood - b.mood)[0] || monthEntries[0];

    // Simple distribution
    const dist = [1,2,3,4,5,6,7].map(v => ({
      mood: v,
      count: monthEntries.filter(e => e.mood === v).length,
      label: MOOD_EMOJIS.find(m => m.value === v)?.label
    }));

    return { avg: avg.toFixed(1), count: monthEntries.length, best, worst, dist };
  }, [entries]);

  // Trend data (last 30 days for line chart)
  const trendData = useMemo(() => {
    const days: any[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = format(subDays(new Date(), i), "yyyy-MM-dd");
      const entry = entries.find(e => e.date === d);
      days.push({
        date: format(subDays(new Date(), i), "MMM d"),
        mood: entry ? entry.mood : null,
      });
    }
    return days;
  }, [entries]);

  // Open log dialog for today or specific date
  const openLog = (date?: string) => {
    const targetDate = date || getTodayKey();
    const existing = getEntryForDate(targetDate);

    if (existing) {
      setEditingEntry(existing);
      setLogMood(existing.mood);
      setLogNote(existing.note);
      setLogTags(existing.tags);
      setLogVoice(existing.voiceNote);
    } else {
      setEditingEntry(null);
      setLogMood(5);
      setLogNote("");
      setLogTags([]);
      setLogVoice(undefined);
    }
    setSelectedDateForLog(targetDate);
    setIsLogDialogOpen(true);
  };

  const closeLogDialog = () => {
    setIsLogDialogOpen(false);
    setEditingEntry(null);
    // Delay clearing the date so the title doesn't briefly show "Log mood" during close animation
    setTimeout(() => setSelectedDateForLog(null), 200);
  };

  const saveLog = async () => {
    if (!selectedDateForLog) return;

    let finalVoice = logVoice;

    // Convert any temporary blob URL voice note to persistent base64
    if (logVoice && logVoice.audioData.startsWith("blob:")) {
      try {
        const res = await fetch(logVoice.audioData);
        const blob = await res.blob();
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
        const dataUrl = await base64Promise;
        finalVoice = { ...logVoice, audioData: dataUrl };
      } catch (e) {
        console.warn("Failed to persist voice blob", e);
      }
    }

    addOrUpdateEntry({
      date: selectedDateForLog,
      mood: logMood,
      note: logNote.trim(),
      tags: logTags,
      voiceNote: finalVoice,
      ...(editingEntry && { id: editingEntry.id, timestamp: editingEntry.timestamp }),
    });

    toast.success(editingEntry ? "Entry updated" : "Mood logged", {
      description: "Thank you for checking in with yourself.",
    });

    closeLogDialog();
    // Auto-switch to calendar or insights after first few logs? Keep user on Today for calm flow
  };

  const handleVoiceComplete = (voice: VoiceNote) => {
    setLogVoice(voice);
  };

  const removeVoiceFromLog = () => {
    setLogVoice(undefined);
  };

  const handleDeleteEntry = (id: string) => {
    deleteEntry(id);
    toast("Entry deleted", { description: "Your log has been removed." });
  };

  // Calendar helpers
  const calendarDays = useMemo(() => {
    const start = startOfMonth(calendarMonth);
    const end = endOfMonth(calendarMonth);
    const days = eachDayOfInterval({ start, end });
    const startWeekday = getDay(start); // 0=Sun
    return { days, startWeekday };
  }, [calendarMonth]);

  const goPrevMonth = () => setCalendarMonth(subMonths(calendarMonth, 1));
  const goNextMonth = () => setCalendarMonth(addMonths(calendarMonth, 1));

  // Heatmap last N days
  const heatmapData = useMemo(() => {
    const result: { date: string; mood?: MoodValue; color?: string }[] = [];
    for (let i = heatmapDays - 1; i >= 0; i--) {
      const d = format(subDays(new Date(), i), "yyyy-MM-dd");
      const entry = getEntryForDate(d);
      result.push({
        date: d,
        mood: entry?.mood,
        color: entry ? getMoodColor(entry.mood) : "#d1d5db22",
      });
    }
    return result;
  }, [entries, getEntryForDate, heatmapDays]);

  // Blueprint chart data (positive/negative impacts)
  const blueprintChartData = useMemo(() => {
    if (!blueprint) return [];
    return blueprint.factors.map(f => ({
      factor: f.factor.length > 16 ? f.factor.slice(0, 14) + "…" : f.factor,
      impact: f.impact,
      full: f.factor,
      samples: f.sampleCount,
    }));
  }, [blueprint]);

  // Export / Import
  const handleImport = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const ok = importData(text);
      if (ok) {
        toast.success("Data imported", { description: "Your mood history has been merged." });
      } else {
        toast.error("Import failed", { description: "Invalid or empty file." });
      }
    };
    input.click();
  };

  const handleClearAll = () => {
    if (!confirm("Delete ALL mood data permanently? This cannot be undone.")) return;
    clearAllData();
    toast("All data cleared", { description: "Fresh start. Your journey begins again." });
  };

  // Quick log for today (one-click from Today view)
  const quickLogToday = (mood: MoodValue) => {
    const today = getTodayKey();
    const existing = getEntryForDate(today);

    if (existing) {
      // Update mood only, keep rest
      addOrUpdateEntry({ ...existing, mood });
      toast.success("Mood updated");
    } else {
      addOrUpdateEntry({
        date: today,
        mood,
        note: "",
        tags: [],
      });
      toast.success("Mood logged", { description: "Beautiful. You can add context anytime." });
    }
  };

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground">Loading your private journal…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20 sm:pb-8">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <span className="text-2xl">🌿</span>
            </div>
            <div>
              <div className="font-semibold tracking-[-0.3px] text-2xl">Micro Mood</div>
              <div className="text-[10px] text-muted-foreground -mt-1">30 seconds a day • discover your code</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Streak */}
            <div 
              onClick={() => setActiveView("insights")}
              className="hidden sm:flex items-center gap-2 rounded-2xl border border-border bg-card px-3.5 py-1.5 text-sm cursor-pointer hover:bg-accent"
            >
              <span className="text-lg">🔥</span>
              <div>
                <span className="font-semibold tabular-nums">{streak.current}</span>
                <span className="text-muted-foreground ml-1 text-xs">day streak</span>
              </div>
            </div>

            <Button variant="ghost" size="icon" onClick={toggleTheme} className="rounded-2xl">
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Calm Navigation */}
        <div className="border-t border-border/60 bg-card/50">
          <div className="mx-auto max-w-4xl px-2 sm:px-5">
            <div className="flex items-center gap-1 overflow-x-auto py-2 no-scrollbar">
              {[
                { id: "today" as const, label: "Today", icon: Home },
                { id: "calendar" as const, label: "Calendar", icon: CalendarIcon },
                { id: "blueprint" as const, label: "Mood Blueprint", icon: BarChart3 },
                { id: "insights" as const, label: "Insights", icon: History },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveView(tab.id)}
                    className={`flex items-center gap-2 whitespace-nowrap rounded-2xl px-4 py-2 text-sm font-medium transition-all ${
                      active 
                        ? "bg-primary text-primary-foreground shadow" 
                        : "hover:bg-accent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 pt-8 pb-10">
        {/* TODAY VIEW */}
        <AnimatePresence mode="wait">
          {activeView === "today" && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
              {/* Hero greeting + streak */}
              <div>
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-sm uppercase tracking-[2px] text-muted-foreground">Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}</div>
                    <h1 className="text-4xl font-semibold tracking-[-1.2px] mt-1">How are you, really?</h1>
                  </div>
                  {streak.current > 0 && (
                    <div className="hidden md:block text-right text-sm text-muted-foreground max-w-[180px]">{streakMessage}</div>
                  )}
                </div>
              </div>

              {/* Quick Mood Selector */}
              <Card className="p-6 sm:p-8 rounded-3xl border-border/70">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <div className="font-medium text-lg">Today’s check-in</div>
                    <div className="text-sm text-muted-foreground">Tap an emotion. Takes 3 seconds.</div>
                  </div>
                  {todayEntry && (
                    <Badge variant="outline" className="rounded-full px-3 py-px text-xs border-primary/30 text-primary">Logged</Badge>
                  )}
                </div>

                <MoodSelector 
                  value={todayEntry?.mood || logMood} 
                  onChange={(m) => {
                    if (todayEntry) {
                      quickLogToday(m);
                    } else {
                      quickLogToday(m);
                    }
                  }} 
                  size="large" 
                />

                <div className="mt-6 flex gap-3">
                  <Button 
                    onClick={() => openLog()} 
                    className="flex-1 rounded-2xl h-12 text-base font-medium active:scale-[0.985] transition"
                    variant={todayEntry ? "secondary" : "default"}
                  >
                    {todayEntry ? "Edit today’s full entry" : "Add note, tags & voice"}
                  </Button>
                  {todayEntry && (
                    <Button variant="outline" onClick={() => openLog()} className="rounded-2xl h-12 px-6">
                      <Edit2 className="mr-2 h-4 w-4" /> Edit
                    </Button>
                  )}
                </div>
              </Card>

              {/* Today’s entry preview (if exists) */}
              {todayEntry && (
                <div>
                  <div className="mb-3 text-sm font-medium text-muted-foreground px-1">Today’s entry</div>
                  <EntryCard entry={todayEntry} onEdit={() => openLog()} onDelete={handleDeleteEntry} />
                </div>
              )}

              {/* Gentle streak + encouragement */}
              <div className="rounded-3xl border border-border/60 bg-card px-6 py-5 text-center">
                <div className="text-3xl mb-1">🔥 {streak.current}</div>
                <div className="font-medium">Current streak • Longest {streak.longest}</div>
                <div className="text-sm text-muted-foreground mt-1">{streakMessage}</div>
              </div>

              {/* Quick tip */}
              <div className="text-center text-xs text-muted-foreground max-w-xs mx-auto">
                Your data lives only on this device. No accounts, no cloud, no tracking.
              </div>
            </motion.div>
          )}

          {/* CALENDAR + HEATMAP VIEW */}
          {activeView === "calendar" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-9">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-3xl font-semibold tracking-tight">Your rhythm</h2>
                    <p className="text-muted-foreground">Tap any day to log or edit</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" onClick={goPrevMonth} className="rounded-2xl"><ChevronLeft className="h-4 w-4" /></Button>
                    <div className="min-w-[138px] text-center font-medium">{format(calendarMonth, "MMMM yyyy")}</div>
                    <Button variant="outline" size="icon" onClick={goNextMonth} className="rounded-2xl"><ChevronRight className="h-4 w-4" /></Button>
                  </div>
                </div>

                {/* Calendar Grid */}
                <Card className="p-5 sm:p-6 rounded-3xl">
                  <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground mb-2">
                    {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => <div key={d}>{d}</div>)}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {/* Leading empty cells */}
                    {Array.from({ length: calendarDays.startWeekday }).map((_, i) => (
                      <div key={`empty-${i}`} className="aspect-square" />
                    ))}
                    {calendarDays.days.map(day => {
                      const dateKey = format(day, "yyyy-MM-dd");
                      const entry = getEntryForDate(dateKey);
                      const isToday = dateKey === getTodayKey();
                      return (
                        <button
                          key={dateKey}
                          onClick={() => openLog(dateKey)}
                          className={`calendar-day aspect-square flex flex-col items-center justify-center border text-sm transition-all active:scale-[0.96] ${
                            entry ? "has-entry border-primary/30 bg-card" : "border-border/60 hover:bg-accent/70"
                          } ${isToday ? "ring-1 ring-primary/60" : ""}`}
                          style={entry ? { backgroundColor: `${getMoodColor(entry.mood)}20` } : {}}
                        >
                          <div className="text-[10px] text-muted-foreground tabular-nums">{format(day, "d")}</div>
                          {entry && <div className="text-2xl leading-none mt-0.5">{MOOD_EMOJIS.find(m => m.value === entry.mood)?.emoji}</div>}
                        </button>
                      );
                    })}
                  </div>
                </Card>
              </div>

              {/* 12-Week Mood Heatmap */}
              <div>
                <div className="flex items-baseline justify-between mb-3 px-1">
                  <div>
                    <div className="font-medium">Mood Rhythm — Last 12 weeks</div>
                    <div className="text-xs text-muted-foreground">Each square = one day. Color = how you felt.</div>
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">{totalEntries} total check-ins</div>
                </div>
                <div className="rounded-3xl border border-border/70 bg-card p-5">
                  <div className="grid grid-cols-7 sm:grid-cols-14 md:grid-cols-21 lg:grid-cols-28 gap-1.5">
                    {heatmapData.map((cell, idx) => (
                      <div
                        key={idx}
                        onClick={() => openLog(cell.date)}
                        className="heatmap-cell aspect-square cursor-pointer"
                        style={{ 
                          backgroundColor: cell.color,
                          border: cell.mood ? "none" : "1px solid var(--border)"
                        }}
                        title={cell.mood ? `${cell.date} — ${MOOD_EMOJIS.find(m => m.value === cell.mood)?.label}` : cell.date}
                      />
                    ))}
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-[10px] text-muted-foreground px-1">
                    <span>Lower</span>
                    {Object.values(MOOD_COLORS).map((c, i) => (
                      <div key={i} className="h-2.5 w-3.5 rounded-sm" style={{ backgroundColor: c }} />
                    ))}
                    <span>Higher</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* BLUEPRINT VIEW — The special feature */}
          {activeView === "blueprint" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
              <div>
                <h2 className="text-3xl font-semibold tracking-[-0.6px]">Mood Blueprint</h2>
                <p className="text-muted-foreground mt-1">Your personal patterns, revealed from the inside out.</p>
              </div>

              {!hasEnoughForBlueprint ? (
                <Card className="rounded-3xl p-10 text-center border-dashed">
                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-4xl">🌱</div>
                  <div className="text-xl font-medium">Your Blueprint is growing</div>
                  <p className="mt-3 max-w-sm mx-auto text-muted-foreground">
                    After 10 check-ins we’ll begin to show exactly how sleep, exercise, Mondays, coffee, and dozens of other factors move your mood.
                  </p>
                  <div className="mt-6 text-sm text-primary font-medium">{10 - totalEntries} more check-ins needed</div>
                </Card>
              ) : (
                <>
                  {/* Summary bar */}
                  <Card className="rounded-3xl p-6">
                    <div className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
                      <div><span className="text-muted-foreground">Analyzed</span> <span className="font-semibold">{blueprint!.totalEntries}</span> days</div>
                      <div><span className="text-muted-foreground">Average mood</span> <span className="font-semibold">{blueprint!.avgMood}</span> / 7</div>
                      <div><span className="text-muted-foreground">Updated</span> {format(new Date(blueprint!.generatedAt), "MMM d")}</div>
                    </div>
                  </Card>

                  {/* The Big Insight */}
                  <Card className="rounded-3xl border-primary/30 bg-primary/5 p-7">
                    <div className="uppercase tracking-[1.5px] text-xs font-medium text-primary mb-2">This Week’s Insight</div>
                    <div className="text-[17px] leading-tight">{blueprint!.insight}</div>
                  </Card>

                  {/* Visual Bar Chart */}
                  <div>
                    <div className="mb-3 px-1 flex items-center justify-between">
                      <div className="font-medium">Impact of different factors</div>
                      <div className="text-xs text-muted-foreground">% change vs your personal average</div>
                    </div>

                    <Card className="rounded-3xl p-5 sm:p-7">
                      <div className="h-[340px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={blueprintChartData} layout="vertical" margin={{ left: 12, right: 16 }}>
                            <CartesianGrid strokeDasharray="2 2" stroke="var(--border)" />
                            <XAxis type="number" domain={["dataMin - 5", "dataMax + 5"]} tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}%`} />
                            <YAxis type="category" dataKey="factor" width={92} tick={{ fontSize: 12 }} />
                            <RechartsTooltip 
                              formatter={(val: any, _name, item: any) => [`${val > 0 ? "+" : ""}${val}%`, item.payload.full]} 
                            />
                            <ReferenceLine x={0} stroke="var(--border)" />
                            <Bar dataKey="impact" radius={[0, 4, 4, 0]} fill="var(--primary)" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>
                    <div className="text-[10px] text-muted-foreground text-center mt-2">Only factors with 3+ samples are shown • Data updates automatically</div>
                  </div>

                  {/* Factor list */}
                  <div className="space-y-2">
                    {blueprint!.factors.map((f, i) => {
                      const isPos = f.impact >= 0;
                      return (
                        <div key={i} className="flex items-center justify-between rounded-2xl border border-border bg-card px-5 py-3.5 text-sm">
                          <div>
                            <span className="font-medium">{f.factor}</span>
                            <span className="ml-2 text-xs text-muted-foreground">({f.sampleCount} days)</span>
                          </div>
                          <div className={`font-mono font-semibold tabular-nums ${isPos ? "text-[#6f8c7d]" : "text-[#b56c5f]"}`}>
                            {isPos ? "+" : ""}{f.impact}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </motion.div>
          )}

          {/* INSIGHTS + HISTORY */}
          {activeView === "insights" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              <div className="flex items-center justify-between">
                <h2 className="text-3xl font-semibold tracking-tight">Insights &amp; History</h2>
                <div className="flex gap-2">
                  <Button onClick={exportJSON} variant="outline" size="sm" className="rounded-2xl gap-1.5"><Download className="h-3.5 w-3.5" /> JSON</Button>
                  <Button onClick={exportCSV} variant="outline" size="sm" className="rounded-2xl gap-1.5"><Download className="h-3.5 w-3.5" /> CSV</Button>
                  <Button onClick={handleImport} variant="outline" size="sm" className="rounded-2xl gap-1.5"><Upload className="h-3.5 w-3.5" /> Import</Button>
                </div>
              </div>

              {/* Monthly Summary */}
              {monthlyStats && (
                <Card className="rounded-3xl p-6">
                  <div className="text-sm font-medium mb-4 text-muted-foreground">This Month</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                    <div>
                      <div className="text-4xl font-semibold tabular-nums tracking-tight">{monthlyStats.count}</div>
                      <div className="text-sm text-muted-foreground">check-ins</div>
                    </div>
                    <div>
                      <div className="text-4xl font-semibold tabular-nums tracking-tight">{monthlyStats.avg}</div>
                      <div className="text-sm text-muted-foreground">average mood</div>
                    </div>
                    <div>
                      <div className="text-3xl mt-1">{MOOD_EMOJIS.find(m => m.value === monthlyStats.best.mood)?.emoji}</div>
                      <div className="text-sm">Best day • {formatShortDate(monthlyStats.best.date)}</div>
                    </div>
                    <div>
                      <div className="text-3xl mt-1">{MOOD_EMOJIS.find(m => m.value === monthlyStats.worst.mood)?.emoji}</div>
                      <div className="text-sm">Lowest day • {formatShortDate(monthlyStats.worst.date)}</div>
                    </div>
                  </div>
                </Card>
              )}

              {/* Trend Line */}
              <div>
                <div className="mb-3 px-1 font-medium">30-day trend</div>
                <Card className="rounded-3xl p-4">
                  <div className="h-52">
                    <ResponsiveContainer>
                      <LineChart data={trendData}>
                        <CartesianGrid strokeDasharray="2 2" stroke="var(--border)" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis domain={[1, 7]} ticks={[1,3,5,7]} tick={{ fontSize: 10 }} />
                        <RechartsTooltip />
                        <Line type="monotone" dataKey="mood" stroke="var(--primary)" strokeWidth={2.5} dot={false} connectNulls />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              {/* History list */}
              <div>
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="font-medium">Past entries</div>
                  <div className="flex gap-2 text-xs">
                    <button onClick={() => setHistoryFilter("all")} className={`px-3 py-1 rounded-2xl transition ${historyFilter === "all" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>All</button>
                    <button onClick={() => setHistoryFilter("month")} className={`px-3 py-1 rounded-2xl transition ${historyFilter === "month" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>This month</button>
                  </div>
                </div>

                <div className="mb-3">
                  <Input 
                    placeholder="Search notes or tags…" 
                    value={searchQuery} 
                    onChange={(e) => setSearchQuery(e.target.value)} 
                    className="rounded-2xl bg-card" 
                  />
                </div>

                {filteredHistory.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground text-sm">No entries match your search.</div>
                )}

                <div className="space-y-3">
                  {filteredHistory.slice(0, 28).map(entry => (
                    <EntryCard 
                      key={entry.id} 
                      entry={entry} 
                      onEdit={() => openLog(entry.date)} 
                      onDelete={handleDeleteEntry} 
                    />
                  ))}
                </div>

                {filteredHistory.length > 28 && (
                  <div className="text-center text-xs text-muted-foreground mt-4">Showing latest 28 of {filteredHistory.length}</div>
                )}
              </div>

              {/* Danger zone */}
              <div className="pt-4 text-center">
                <Button variant="ghost" size="sm" onClick={handleClearAll} className="text-destructive/70 hover:text-destructive gap-2 rounded-2xl">
                  <Trash2 className="h-3.5 w-3.5" /> Reset all data
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Floating action for quick log (mobile friendly) */}
      {activeView !== "today" && (
        <button 
          onClick={() => openLog()} 
          className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl active:scale-95 transition"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {/* LOG / EDIT DIALOG — The heart of quick + rich capture */}
      <Dialog open={isLogDialogOpen} onOpenChange={(o) => !o && closeLogDialog()}>
        <DialogContent className="max-w-lg rounded-3xl gap-0 p-0 overflow-hidden dialog-content">
          <div className="p-6 pb-4">
            <DialogHeader>
              <DialogTitle className="text-2xl tracking-tight">
                {selectedDateForLog === getTodayKey() 
                  ? "Today’s mood" 
                  : selectedDateForLog 
                    ? formatShortDate(selectedDateForLog) 
                    : "Log mood"}
              </DialogTitle>
            </DialogHeader>

            <div className="mt-6 space-y-7">
              {/* Mood */}
              <div>
                <div className="mb-3 text-sm font-medium text-muted-foreground">How are you feeling?</div>
                <MoodSelector value={logMood} onChange={setLogMood} />
              </div>

              {/* Note */}
              <div>
                <div className="mb-2 text-sm font-medium text-muted-foreground">A few words (optional)</div>
                <Textarea 
                  value={logNote} 
                  onChange={(e) => setLogNote(e.target.value)} 
                  placeholder="What shaped your day?" 
                  className="min-h-[92px] rounded-2xl resize-y text-[15px]" 
                />
              </div>

              {/* Tags */}
              <div>
                <div className="mb-2 text-sm font-medium text-muted-foreground">Context tags</div>
                <TagSelector selected={logTags} onChange={setLogTags} />
              </div>

              {/* Voice — The magic feature */}
              <div>
                <div className="mb-2 flex items-center justify-between text-sm font-medium text-muted-foreground">
                  <span>Voice note (optional)</span>
                  <span className="font-normal text-[10px] tracking-wide">TRANSCRIBED + TONE ANALYZED</span>
                </div>
                <VoiceRecorder 
                  onVoiceComplete={handleVoiceComplete} 
                  existingVoice={logVoice} 
                  onRemove={removeVoiceFromLog} 
                />
              </div>
            </div>
          </div>

          <DialogFooter className="border-t bg-muted/30 p-4 sm:p-5 flex-row gap-3">
            <Button variant="ghost" onClick={closeLogDialog} className="flex-1 rounded-2xl">Cancel</Button>
            <Button onClick={saveLog} className="flex-1 rounded-2xl font-medium">Save entry</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
