"use client";

import { useRef } from "react";
import { blankRow, type DayRow } from "@/lib/data";
import { isConclusion, toggleConclusion } from "@/lib/entry-text";
import type { Project } from "@/lib/types";
import s from "./today.module.css";

interface Props {
  title: string;
  rows: DayRow[];
  invalid: Set<string>;
  projects: Project[];
  onChange: (rows: DayRow[]) => void;
  onSave: () => void;
  saving: boolean;
  dirty: boolean;
  justSaved: boolean;
}

export function DayEditor({ title, rows, invalid, projects, onChange, onSave, saving, dirty, justSaved }: Props) {
  const inputs = useRef(new Map<string, HTMLTextAreaElement>());
  // Focus a row after the parent has re-rendered with it.
  const focusRow = (key: string) => requestAnimationFrame(() => inputs.current.get(key)?.focus());

  const update = (key: string, patch: Partial<DayRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const addRow = (projectId = "", after?: string) => {
    const row = blankRow(projectId);
    const i = after ? rows.findIndex((r) => r.key === after) + 1 : rows.length;
    onChange([...rows.slice(0, i), row, ...rows.slice(i)]);
    focusRow(row.key);
  };

  const removeRow = (key: string) => {
    const next = rows.filter((r) => r.key !== key);
    onChange(next.length ? next : [blankRow()]);
  };

  const onKeyDown = (e: React.KeyboardEvent, row: DayRow) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      addRow(row.projectId, row.key);
    }
  };

  const active = projects.filter((p) => !p.archived);

  return (
    <>
      <div className={s.cardHead}>
        <h2 className={s.cardTitle}>{title}</h2>
        <span className={s.meta}>按 Enter 換下一列；一件事告一段落時，標成「結論」</span>
      </div>

      <ol className={s.rows}>
        {rows.map((row, i) => {
          const p = projects.find((x) => x.id === row.projectId);
          const done = isConclusion(row.text);
          const bad = invalid.has(row.key);
          return (
            <li key={row.key} className={s.row}>
              <span className={s.rowNum}>{i + 1}.</span>
              <select
                aria-label="專案"
                className={`${s.select} ${bad && !row.projectId ? s.missing : ""}`}
                style={p ? { background: `var(--${p.color})`, color: `var(--${p.color}-ink)` } : undefined}
                value={row.projectId}
                onChange={(e) => update(row.key, { projectId: e.target.value })}
              >
                <option value="">選擇專案…</option>
                {active.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                {p?.archived && <option value={p.id}>{p.name}</option>}
              </select>
              <div className={s.textWrap}>
                <textarea
                  ref={(el) => { if (el) inputs.current.set(row.key, el); else inputs.current.delete(row.key); }}
                  aria-label="做了什麼"
                  className={`${s.text} ${bad && !row.text.trim() ? s.missing : ""}`}
                  rows={1}
                  placeholder="做了什麼…"
                  value={row.text}
                  onChange={(e) => update(row.key, { text: e.target.value })}
                  onKeyDown={(e) => onKeyDown(e, row)}
                />
              </div>
              <button
                type="button"
                className={`${s.conclusionBtn} ${done ? s.conclusionOn : ""}`}
                title={done ? "結論：會出現在履歷頁（點一下取消）" : "標成結論：一件事告一段落，寫做了什麼和成果"}
                aria-pressed={done}
                onClick={() => { update(row.key, { text: toggleConclusion(row.text) }); focusRow(row.key); }}
              >
                結論
              </button>
              <button type="button" className={s.iconBtn} aria-label="刪除這一列" onClick={() => removeRow(row.key)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </li>
          );
        })}
      </ol>

      {invalid.size > 0 && <p className={s.warn} role="alert">每一列都要選專案並填寫內容（已標紅的欄位）。</p>}

      <div className={s.editorFoot}>
        <button className="btn btn-ghost" onClick={() => addRow(rows.at(-1)?.projectId)}>＋ 新增一列</button>
        <div className={s.footRight}>
          <span className={`${s.saved} ${justSaved ? s.savedOn : ""}`} aria-live="polite">{justSaved ? "已儲存" : ""}</span>
          {dirty && !justSaved && <span className={s.meta}>尚未儲存</span>}
          <button className="btn btn-ghost" onClick={() => onChange([blankRow()])}>清空</button>
          <button className="btn btn-primary" onClick={onSave} disabled={saving}>{saving ? "儲存中…" : "儲存紀錄"}</button>
        </div>
      </div>
    </>
  );
}
