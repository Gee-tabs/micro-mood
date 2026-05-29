"use client";

import React, { useState } from "react";
import { MoodEntry, MOOD_EMOJIS } from "@/lib/types";
import { getMoodColor, getMoodLabel, formatDisplayDate } from "@/lib/mood-utils";
import { Play, Pause, Trash2, Edit2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EntryCardProps {
  entry: MoodEntry;
  onEdit?: (entry: MoodEntry) => void;
  onDelete?: (id: string) => void;
  compact?: boolean;
}

export default function EntryCard({ entry, onEdit, onDelete, compact }: EntryCardProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  const moodColor = getMoodColor(entry.mood);

  const toggleVoice = () => {
    if (!entry.voiceNote) return;

    if (!audioRef.current) {
      audioRef.current = new Audio(entry.voiceNote.audioData);
      audioRef.current.onended = () => setIsPlaying(false);
    }
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => setIsPlaying(false));
      setIsPlaying(true);
    }
  };

  const handleDelete = () => {
    if (onDelete && confirm("Delete this mood entry?")) {
      onDelete(entry.id);
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-3.5">
        <div 
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-3xl"
          style={{ backgroundColor: `${moodColor}22` }}
        >
          {MOOD_EMOJIS.find(m => m.value === entry.mood)?.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium tabular-nums text-sm">{formatDisplayDate(entry.date)}</span>
            <span className="text-xs text-muted-foreground">{getMoodLabel(entry.mood)}</span>
          </div>
          {entry.note && (
            <p className="text-sm text-muted-foreground line-clamp-1 mt-px pr-2">{entry.note}</p>
          )}
        </div>
        {entry.voiceNote && (
          <button onClick={toggleVoice} className="text-primary">
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="entry-card group rounded-3xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div 
              className="flex h-14 w-14 items-center justify-center rounded-2xl text-[42px] shadow-sm"
              style={{ backgroundColor: `${moodColor}25` }}
            >
              {MOOD_EMOJIS.find(m => m.value === entry.mood)?.emoji}
            </div>
            <div>
              <div className="text-xl font-semibold tracking-tight">{getMoodLabel(entry.mood)}</div>
              <div className="text-sm text-muted-foreground">{formatDisplayDate(entry.date)}</div>
            </div>
          </div>
        </div>

        <div className="flex gap-1 opacity-60 group-hover:opacity-100 transition">
          {onEdit && (
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(entry)}>
              <Edit2 className="h-4 w-4" />
            </Button>
          )}
          {onDelete && (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive/70 hover:text-destructive" onClick={handleDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {entry.note && (
        <div className="mt-4 text-[15px] leading-relaxed text-foreground/90 pl-1">
          {entry.note}
        </div>
      )}

      {entry.tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 pl-1">
          {entry.tags.map(tag => (
            <span key={tag} className="inline-block rounded-xl bg-secondary px-3 py-px text-xs font-medium text-secondary-foreground">
              {tag}
            </span>
          ))}
        </div>
      )}

      {entry.voiceNote && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-muted/60 px-4 py-3 text-sm">
          <button 
            onClick={toggleVoice}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-px" />}
          </button>
          <div className="flex-1 min-w-0">
            <div className="font-medium">Voice note • {entry.voiceNote.duration}s</div>
            <div className="text-xs text-muted-foreground truncate">{entry.voiceNote.tone.label}</div>
          </div>
          {entry.voiceNote.transcript && (
            <div className="max-w-[160px] text-xs italic text-muted-foreground line-clamp-2 hidden sm:block">
              “{entry.voiceNote.transcript}”
            </div>
          )}
        </div>
      )}
    </div>
  );
}

