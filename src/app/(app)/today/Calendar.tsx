"use client";

import { useState } from "react";
import { fmtDate, parseDate } from "@/lib/dates";
import type { Entry, Project, Task } from "@/lib/types";
import s from "./today.module.css";

interface Props {
  today: string;
  viewDate: string;
  projects: Project[];
  tasks: Task[];
  entries: Entry[];
  onNewTask: (date: string) => void;
  onOpenTask: (task: Task) => void;
  onOpenDay: (date: string) => void;
  onDrop: (src: { task?: Task; entry?: Entry }, date: string, copy: boolean) => void;
}

interface Chip { id: string; text: string; projectId: string; done: boolean; task?: Task; entry?: Entry }

// Month grid, weeks start on Monday. Chips are the day's open tasks plus what
// was actually recorded that day (entries). Drag a task to move it; hold Ctrl
// while dropping to copy (entries can only be copied, as a new task).
export function Calendar({ today, viewDate, projects, tasks, entries, onNewTask, onOpenTask, onOpenDay, onDrop }: Props) {
  const [cursor, setCursor] = useState(() => { const d = parseDate(today); d.setDate(1); return d; });
  const [over, setOver] = useState<string | null>(null);

  const y = cursor.getFullYear();
  const m = cursor.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const weeks = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7);
  const color = (id: string) => projects.find((p) => p.id === id)?.color;

  const chipsFor = (ds: string): Chip[] => [
    ...tasks
      .filter((t) => t.date === ds && !(t.done && t.entry_id))
      .map((t) => ({ id: t.id, text: t.content, projectId: t.project_id, done: t.done, task: t })),
    ...entries
      .filter((e) => e.date === ds)
      .map((e) => ({ id: e.id, text: e.detail, projectId: e.project_id, done: true, entry: e })),
  ].sort((a, b) => Number(a.done) - Number(b.done));

  const findSrc = (key: string) => {
    const [kind, id] = key.split(":");
    return kind === "task" ? { task: tasks.find((t) => t.id === id) } : { entry: entries.find((e) => e.id === id) };
  };

  const shift = (n: number) => setCursor(new Date(y, m + n, 1));

  return (
    <>
      <div className={s.cardHead}>
        <h2 className={s.cardTitle}>{y} 年 {m + 1} 月</h2>
        <div className={s.calNav}>
          <button className={s.iconBtn} aria-label="上個月" onClick={() => shift(-1)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button className="btn btn-soft" onClick={() => { const d = parseDate(today); d.setDate(1); setCursor(d); }}>本月</button>
          <button className={s.iconBtn} aria-label="下個月" onClick={() => shift(1)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>

      <div className={s.weekdays} aria-hidden="true">
        {["一", "二", "三", "四", "五", "六", "日"].map((w) => <span key={w}>{w}</span>)}
      </div>
      <div className={s.calGrid}>
        {Array.from({ length: weeks * 7 }, (_, i) => {
          const d = new Date(y, m, 1 - lead + i);
          const ds = fmtDate(d);
          const cls = [
            s.cell,
            d.getMonth() !== m && s.otherMonth,
            ds === today && s.isToday,
            ds === viewDate && s.isViewing,
            over === ds && s.dragOver,
          ].filter(Boolean).join(" ");
          return (
            <div
              key={ds}
              className={cls}
              onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) onNewTask(ds); }}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = e.ctrlKey ? "copy" : "move"; setOver(ds); }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const src = findSrc(e.dataTransfer.getData("text/plain"));
                if (src.task || src.entry) onDrop(src, ds, e.ctrlKey || !!src.entry);
              }}
              title="點一下新增待辦"
            >
              <span className={s.dayNum}>{d.getDate()}</span>
              <div className={s.chips}>
                {chipsFor(ds).map((c) => {
                  const col = color(c.projectId);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      draggable
                      className={`${s.chip} ${c.done ? s.chipDone : ""} ${!c.done && ds < today ? s.chipOverdue : ""}`}
                      style={col ? { background: `var(--${col})`, color: `var(--${col}-ink)` } : undefined}
                      title={c.entry ? `${c.text}（點一下打開這天的紀錄）` : c.text}
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", `${c.task ? "task" : "entry"}:${c.id}`); e.dataTransfer.effectAllowed = "copyMove"; }}
                      onClick={() => (c.task ? onOpenTask(c.task) : onOpenDay(ds))}
                    >
                      {c.text}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className={s.hint}>點日期新增待辦；拖曳待辦可以改日期，按住 Ctrl 拖曳是複製。</p>
    </>
  );
}
