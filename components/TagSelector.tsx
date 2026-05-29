"use client";

import React from "react";
import { CONTEXT_TAGS } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TagSelectorProps {
  selected: string[];
  onChange: (tags: string[]) => void;
}

export default function TagSelector({ selected, onChange }: TagSelectorProps) {
  const toggleTag = (tag: string) => {
    if (selected.includes(tag)) {
      onChange(selected.filter(t => t !== tag));
    } else {
      onChange([...selected, tag]);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {CONTEXT_TAGS.map((tag) => {
        const isSelected = selected.includes(tag);
        return (
          <button
            key={tag}
            onClick={() => toggleTag(tag)}
            className={cn(
              "tag-pill inline-flex items-center rounded-2xl border px-3.5 py-1.5 text-sm font-medium transition-all active:scale-[0.985]",
              isSelected 
                ? "selected border-primary bg-primary text-primary-foreground" 
                : "border-border bg-card hover:bg-accent hover:text-foreground text-muted-foreground"
            )}
          >
            {tag}
          </button>
        );
      })}
    </div>
  );
}
