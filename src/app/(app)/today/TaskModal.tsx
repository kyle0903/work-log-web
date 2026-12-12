"use client";

import { useState } from "react";
import type { Project, Task } from "@/lib/types";
import { Modal, ModalActions } from "@/components/Modal";
import s from "./today.module.css";

export interface TaskDraft { task?: Task; date: string; projectId: string; content: string }

interface Props {
  draft: TaskDraft;
  projects: Project[];
  onSave: (draft: TaskDraft, asCopy: boolean) => void;
  onDelete: (task: Task) => void;
  onClose: () => void;
}

export function TaskModal({ draft, projects, onSave, onDelete, onClose }: Props) {
  const [date, setDate] = useState(draft.date);
  const [projectId, setProjectId] = useState(draft.projectId);
  const [content, setContent] = useState(draft.content);
  const [tried, setTried] = useState(false);

  const ok = date && projectId && content.trim();
  const submit = (asCopy = false) => {
    setTried(true);
    if (ok) onSave({ ...draft, date, projectId, content: content.trim() }, asCopy);
  };
  const miss = (v: string) => (tried && !v.trim() ? s.missing : "");

  return (
    <Modal title={draft.task ? "編輯待辦" : "新增待辦"} onClose={onClose}>
      <div className={s.form}>
        <label>日期
          <input type="date" className={`input ${miss(date)}`} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>專案
          <select className={`input ${miss(projectId)}`} value={projectId}
            onChange={(e) => setProjectId(e.target.value)}>
            <option value="">選擇專案…</option>
            {projects.filter((p) => !p.archived || p.id === projectId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label>內容
          <input type="text" className={`input ${miss(content)}`} value={content} placeholder="要做什麼…" autoFocus
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
        </label>
      </div>
      <ModalActions>
        {draft.task && <button className={`btn btn-ghost ${s.danger}`} onClick={() => onDelete(draft.task!)}>刪除</button>}
        <span style={{ flex: 1 }} />
        {draft.task && <button className="btn btn-soft" onClick={() => submit(true)} title="用目前的日期與內容另存一筆新的待辦">另存複本</button>}
        <button className="btn btn-ghost" onClick={onClose}>取消</button>
        <button className="btn btn-primary" onClick={() => submit()}>儲存</button>
      </ModalActions>
    </Modal>
  );
}
