"use client";

import { useMemo } from "react";
import { historyDate } from "@/lib/dates";
import type { Entry } from "@/lib/types";
import s from "./today.module.css";

interface Props {
  entries: Entry[];
  viewDate: string;
  onPick: (date: string) => void;
  onClose: () => void;
}

// Drawer listing every recorded day, newest first.
export function History({ entries, viewDate, onPick, onClose }: Props) {
  const days = useMemo(() => {
    const byDate = new Map<string, string[]>();
    for (const e of entries) {
      const list = byDate.get(e.date) ?? [];
      list.push(e.detail);
      byDate.set(e.date, list);
    }
    return [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [entries]);

  return (
    <aside className={s.drawer} aria-label="歷史紀錄">
      <div className={s.drawerHead}>
        <h2 className={s.cardTitle}>歷史紀錄</h2>
        <button className={s.iconBtn} aria-label="關閉歷史紀錄" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      {days.length === 0 ? (
        <p className={s.empty}>還沒有任何紀錄。</p>
      ) : (
        <ul className={s.historyList}>
          {days.map(([date, lines]) => (
            <li key={date}>
              <button className={`${s.historyItem} ${date === viewDate ? s.historyActive : ""}`} onClick={() => onPick(date)}>
                <span className={s.historyDate}>{historyDate(date)} · {lines.length} 件</span>
                <span className={s.historyPreview}>{lines.join("、")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
