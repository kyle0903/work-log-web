"use client";

import { useCallback, useEffect, useState } from "react";
import { loadAll, saveDay, insertTask, updateTask, deleteTask, blankRow, type DayRow } from "@/lib/data";
import { longDate, shortDate, todayStr } from "@/lib/dates";
import type { Entry, Project, Task } from "@/lib/types";
import { DayEditor } from "./DayEditor";
import { Calendar } from "./Calendar";
import { TaskModal, type TaskDraft } from "./TaskModal";
import { History } from "./History";
import { Modal, ModalActions, ModalText } from "@/components/Modal";
import s from "./today.module.css";

interface Data { projects: Project[]; entries: Entry[]; tasks: Task[] }

export function Today() {
  const [today] = useState(todayStr);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [viewDate, setViewDate] = useState(today);
  const [rows, setRows] = useState<DayRow[]>([blankRow()]);
  const [dirty, setDirty] = useState(false);
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [taskDraft, setTaskDraft] = useState<TaskDraft | null>(null);

  const rowsFor = useCallback((d: Data, date: string): DayRow[] => {
    const list = d.entries.filter((e) => e.date === date).sort((a, b) => a.position - b.position);
    if (!list.length) return [blankRow()];
    return list.map((e) => ({
      key: e.id,
      id: e.id,
      projectId: e.project_id,
      text: e.detail,
      taskId: d.tasks.find((t) => t.entry_id === e.id)?.id,
    }));
  }, []);

  const refresh = useCallback(async (date: string) => {
    const d = await loadAll();
    setData(d);
    setRows(rowsFor(d, date));
    setDirty(false);
    setInvalid(new Set());
  }, [rowsFor]);

  useEffect(() => {
    let alive = true;
    loadAll()
      .then((d) => { if (alive) { setData(d); setRows(rowsFor(d, today)); } })
      .catch((e) => alive && setError(String(e.message ?? e)));
    return () => { alive = false; };
  }, [rowsFor, today]);

  // ── Day editing ──────────────────────────────────────────
  const editRows = (next: DayRow[]) => { setRows(next); setDirty(true); };

  const save = useCallback(async (): Promise<boolean> => {
    if (!data || saving) return false;
    const filled = rows.filter((r) => r.projectId || r.text.trim());
    const bad = new Set(filled.filter((r) => !r.projectId || !r.text.trim()).map((r) => r.key));
    setInvalid(bad);
    if (bad.size) return false;
    setSaving(true);
    try {
      await saveDay(viewDate, filled, data.entries.filter((e) => e.date === viewDate));
      await refresh(viewDate);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);
      return true;
    } catch (e) {
      setError(`儲存失敗：${(e as Error).message}`);
      return false;
    } finally {
      setSaving(false);
    }
  }, [data, rows, saving, viewDate, refresh]);

  // Ctrl+S / ⌘S saves, and leaving with unsaved rows asks first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(); }
    };
    const onLeave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("beforeunload", onLeave); };
  }, [save, dirty]);

  // ── Switching days (history, calendar) ───────────────────
  const goTo = (date: string) => {
    if (!data || date === viewDate) return;
    if (dirty && rows.some((r) => r.text.trim())) { setPendingDate(date); return; }
    setViewDate(date);
    setRows(rowsFor(data, date));
    setDirty(false);
    setInvalid(new Set());
  };
  const resolvePending = async (mode: "save" | "discard") => {
    const date = pendingDate!;
    setPendingDate(null);
    if (mode === "save" && !(await save())) return;
    const d = mode === "save" ? await loadAll() : data!;
    setData(d);
    setViewDate(date);
    setRows(rowsFor(d, date));
    setDirty(false);
  };

  // ── Tasks ────────────────────────────────────────────────
  const patchTask = async (id: string, patch: Partial<Task>) => {
    setData((d) => d && { ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
    try { await updateTask(id, patch); } catch (e) { setError((e as Error).message); }
  };

  // Ticking a task records it in today's rows; unticking takes it back out.
  const toggleTask = (task: Task, done: boolean) => {
    if (done) {
      patchTask(task.id, { done: true, date: today });
      if (viewDate === today && !rows.some((r) => r.taskId === task.id)) {
        const kept = rows.filter((r) => r.projectId || r.text.trim());
        editRows([...kept, { ...blankRow(task.project_id), text: task.content, taskId: task.id }]);
      }
    } else {
      patchTask(task.id, { done: false, entry_id: null });
      if (viewDate === today) {
        const kept = rows.filter((r) => r.taskId !== task.id && !(task.entry_id && r.id === task.entry_id));
        if (kept.length !== rows.length) editRows(kept.length ? kept : [blankRow()]);
      }
    }
  };

  const saveTaskDraft = async (draft: TaskDraft, asCopy: boolean) => {
    const fields = { date: draft.date, project_id: draft.projectId, content: draft.content.trim() };
    setTaskDraft(null);
    try {
      if (draft.task && !asCopy) await patchTask(draft.task.id, fields);
      else {
        const t = await insertTask(fields);
        setData((d) => d && { ...d, tasks: [...d.tasks, t] });
      }
    } catch (e) { setError((e as Error).message); }
  };

  const removeTask = async (task: Task) => {
    setTaskDraft(null);
    setData((d) => d && { ...d, tasks: d.tasks.filter((t) => t.id !== task.id) });
    try { await deleteTask(task.id); } catch (e) { setError((e as Error).message); }
  };

  const moveOrCopy = async (src: { task?: Task; entry?: Entry }, date: string, copy: boolean) => {
    if (copy) {
      const project_id = src.task?.project_id ?? src.entry!.project_id;
      const content = src.task?.content ?? src.entry!.detail;
      const t = await insertTask({ date, project_id, content });
      setData((d) => d && { ...d, tasks: [...d.tasks, t] });
    } else if (src.task && src.task.date !== date) {
      await patchTask(src.task.id, { date });
    }
  };

  if (error && !data) return <p className={s.error}>{error}</p>;
  if (!data) return <p className={s.loading}>載入中…</p>;

  const agenda = data.tasks
    .filter((t) => t.date === today || (t.date < today && !t.done))
    .sort((a, b) => a.date.localeCompare(b.date));
  const project = (id: string) => data.projects.find((p) => p.id === id);
  const isToday = viewDate === today;

  return (
    <div className={s.page}>
      <header className={`${s.head} rise`}>
        <div>
          <h1 className={s.title}>{longDate(viewDate)}</h1>
          {!isToday && (
            <p className={s.sub}>
              正在看歷史紀錄 · <button className={s.link} onClick={() => goTo(today)}>回到今天</button>
            </p>
          )}
        </div>
        <button className={`btn ${historyOpen ? "btn-primary" : "btn-soft"}`} onClick={() => setHistoryOpen((o) => !o)}>
          歷史紀錄
        </button>
      </header>

      {error && <p className={s.error} role="alert">{error} <button className={s.link} onClick={() => setError("")}>關閉</button></p>}

      <section className={`${s.card} rise`} style={{ "--d": ".05s" } as React.CSSProperties}>
        <div className={s.cardHead}>
          <h2 className={s.cardTitle}>今日待辦</h2>
          {agenda.length > 0 && <span className={s.meta}>剩 {agenda.filter((t) => !t.done).length} / {agenda.length} 項</span>}
        </div>
        {agenda.length === 0 ? (
          <p className={s.empty}>今天沒有排定的待辦。點行事曆上的日期就能新增。</p>
        ) : (
          <ul className={s.agenda}>
            {agenda.map((t) => {
              const p = project(t.project_id);
              return (
                <li key={t.id}>
                  <label className={`${s.agendaItem} ${t.done ? s.checked : ""}`}>
                    <input type="checkbox" checked={t.done} onChange={(e) => toggleTask(t, e.target.checked)} />
                    {t.date < today && !t.done && <span className={s.overdue}>逾期 {shortDate(t.date)}</span>}
                    {p && <span className={s.pill} style={{ background: `var(--${p.color})`, color: `var(--${p.color}-ink)` }}>{p.name}</span>}
                    <span>{t.content}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className={s.columns}>
        <section className={`${s.card} rise`} style={{ "--d": ".1s" } as React.CSSProperties}>
          <DayEditor
            title={isToday ? "今天做了什麼" : "這天做了什麼"}
            rows={rows}
            invalid={invalid}
            projects={data.projects}
            onChange={editRows}
            onSave={save}
            saving={saving}
            dirty={dirty}
            justSaved={justSaved}
          />
        </section>
        <section className={`${s.card} rise`} style={{ "--d": ".15s" } as React.CSSProperties}>
          <Calendar
            today={today}
            viewDate={viewDate}
            projects={data.projects}
            tasks={data.tasks}
            entries={data.entries}
            onNewTask={(date) => setTaskDraft({ date, projectId: "", content: "" })}
            onOpenTask={(task) => setTaskDraft({ task, date: task.date, projectId: task.project_id, content: task.content })}
            onOpenDay={goTo}
            onDrop={moveOrCopy}
          />
        </section>
      </div>

      {historyOpen && (
        <History
          entries={data.entries}
          viewDate={viewDate}
          onPick={goTo}
          onClose={() => { setHistoryOpen(false); if (!isToday) goTo(today); }}
        />
      )}

      {taskDraft && (
        <TaskModal
          draft={taskDraft}
          projects={data.projects}
          onSave={saveTaskDraft}
          onDelete={removeTask}
          onClose={() => setTaskDraft(null)}
        />
      )}

      {pendingDate && (
        <Modal title="有未儲存的內容" onClose={() => setPendingDate(null)}>
          <ModalText>這天的紀錄還沒儲存，直接切換會遺失未儲存的內容。</ModalText>
          <ModalActions>
            <button className="btn btn-ghost" onClick={() => setPendingDate(null)}>取消</button>
            <button className="btn btn-soft" onClick={() => resolvePending("discard")}>直接切換</button>
            <button className="btn btn-primary" onClick={() => resolvePending("save")}>儲存後切換</button>
          </ModalActions>
        </Modal>
      )}
    </div>
  );
}
