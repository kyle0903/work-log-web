"use client";

import { useState } from "react";
import s from "./manage.module.css";

interface Props {
  value: string;
  label: string;
  placeholder?: string;
  className?: string;
  /** Called with the trimmed new value when it changed. Throw to keep editing. */
  onCommit: (value: string) => Promise<void> | void;
}

// A text field that looks like plain text until hovered or focused. Enter or
// leaving the field saves; Escape puts the old value back.
export function InlineInput({ value, label, placeholder, className, onCommit }: Props) {
  const [draft, setDraft] = useState(value);
  const [prev, setPrev] = useState(value);
  if (value !== prev) { setPrev(value); setDraft(value); } // reset when the saved value changes

  const commit = async () => {
    const v = draft.trim();
    if (v === value) return setDraft(value);
    if (!v) return setDraft(value);
    try { await onCommit(v); } catch { setDraft(value); }
  };

  return (
    <input
      aria-label={label}
      className={`${s.inline} ${className ?? ""}`}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
        if (e.key === "Escape") { setDraft(value); requestAnimationFrame(() => (e.target as HTMLInputElement).blur()); }
      }}
    />
  );
}
