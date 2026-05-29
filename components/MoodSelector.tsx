"use client";

import React from "react";
import { MOOD_EMOJIS, MoodValue } from "@/lib/types";
import { cn } from "@/lib/utils";

interface MoodSelectorProps {
  value?: MoodValue;
  onChange: (mood: MoodValue) => void;
  size?: "default" | "large";
}

export default function MoodSelector({ value, onChange, size = "default" }: MoodSelectorProps) {
  return (
    <div className="grid grid-cols-7 gap-2 sm:gap-3">
      {MOOD_EMOJIS.map((mood) => {
        const isSelected = value === mood.value;
        return (
          <button
            key={mood.value}
            onClick={() => onChange(mood.value)}
            className={cn(
              "mood-btn group flex flex-col items-center justify-center rounded-3xl border py-3.5 sm:py-4 transition-all active:scale-[0.985]",
              "border-border bg-card hover:border-primary/40",
              isSelected && "selected border-primary bg-primary/5 dark:bg-primary/10",
              size === "large" && "py-5 sm:py-6"
            )}
            aria-label={`${mood.label} - ${mood.desc}`}
          >
            <div className={cn(
              "text-4xl sm:text-[42px] transition-transform",
              isSelected && "scale-110"
            )}>
              {mood.emoji}
            </div>
            <div className={cn(
              "mt-1.5 text-[10px] font-medium tracking-[0.5px] uppercase transition-colors",
              isSelected ? "text-primary" : "text-muted-foreground group-hover:text-foreground/80"
            )}>
              {mood.label}
            </div>
          </button>
        );
      })}
    </div>
  );
}
