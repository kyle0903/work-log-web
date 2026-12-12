"use client";

import { useState } from "react";
import { deleteRow, insertRow, PALETTE, rpc, updateRow } from "@/lib/data";
import type { Project } from "@/lib/types";
import { Modal, ModalActions, ModalText } from "@/components/Modal";
import { InlineInput } from "./InlineInput";
import type { PanelProps } from "./Manage";
import s from "./manage.module.css";

const COLOR_NAME = { sage: "鼠尾草綠", apricot: "杏桃", lavender: "薰衣草", mist: "霧藍", rose: "玫瑰" };

export function ProjectsPanel({ data, fail, run }: PanelProps) {
  const [newName, setNewName] = useState("");
  const [merge, setMerge] = useState<{ src: Project; dst: Project } | null>(null);
  const projects = [...data.projects].sort((a, b) => a.sort_order - b.sort_order);
  const count = (id: string) => ({
    entries: data.entries.filter((e) => e.project_id === id).length,
    tasks: data.tasks.filter((t) => t.project_id === id).length,
  });

  const rename = async (p: Project, name: string) => {
    if (data.projects.some((x) => x.id !== p.id && x.name === name)) {
      const dst = data.projects.find((x) => x.name === name)!;
      setMerge({ src: p, dst });
      throw new Error("name taken"); // keeps the input on the old name; the modal offers a merge
    }
    if (!(await run(() => updateRow("projects", p.id, { name })))) throw new Error("rename failed");
  };

  const swap = (i: number, j: number) => run(async () => {
    const a = projects[i], b = projects[j];
    await updateRow("projects", a.id, { sort_order: b.sort_order });
    await updateRow("projects", b.id, { sort_order: a.sort_order });
  });

  const add = async () => {
    const name = newName.trim();
    if (!name) return;
    if (data.projects.some((p) => p.name === name)) return fail(`已經有「${name}」這個專案了`);
    await run(() => insertRow("projects", {
      name, color: PALETTE[data.projects.length % PALETTE.length],
      sort_order: Math.max(-1, ...data.projects.map((p) => p.sort_order)) + 1,
    }));
    setNewName("");
  };

  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <h2 className={s.cardTitle}>專案</h2>
        <p className={s.muted}>改名直接點名稱。名稱改成另一個專案的名字，就會詢問是否合併。</p>
      </div>

      <ul className={s.list}>
        {projects.map((p, i) => {
          const c = count(p.id);
          return (
            <li key={p.id} className={`${s.item} ${p.archived ? s.archived : ""}`}>
              <div className={s.swatches} role="radiogroup" aria-label={`${p.name} 的顏色`}>
                {PALETTE.map((key) => (
                  <button key={key} role="radio" aria-checked={p.color === key} aria-label={COLOR_NAME[key]} title={COLOR_NAME[key]}
                    className={`${s.swatch} ${p.color === key ? s.swatchOn : ""}`}
                    style={{ background: `var(--${key})`, borderColor: `var(--${key}-ink)` }}
                    onClick={() => p.color !== key && run(() => updateRow("projects", p.id, { color: key }))} />
                ))}
              </div>
              <InlineInput value={p.name} label="專案名稱" onCommit={(v) => rename(p, v)} />
              <span className={s.muted}>{c.entries} 筆{p.archived ? " · 已封存" : ""}</span>
              <div className={s.actions}>
                <button className={s.iconBtn} aria-label="往上移" disabled={i === 0} onClick={() => swap(i, i - 1)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
                </button>
                <button className={s.iconBtn} aria-label="往下移" disabled={i === projects.length - 1} onClick={() => swap(i, i + 1)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                </button>
                <select className={s.smallSelect} aria-label={`把 ${p.name} 合併到…`} value=""
                  onChange={(e) => setMerge({ src: p, dst: data.projects.find((x) => x.id === e.target.value)! })}>
                  <option value="">合併到…</option>
                  {projects.filter((x) => x.id !== p.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <button className="btn btn-ghost" onClick={() => run(() => updateRow("projects", p.id, { archived: !p.archived }))}>
                  {p.archived ? "取消封存" : "封存"}
                </button>
                {c.entries + c.tasks === 0 && (
                  <button className={`btn btn-ghost ${s.danger}`} onClick={() => run(() => deleteRow("projects", p.id))}>刪除</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <form className={s.addRow} onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="input" placeholder="新增專案名稱…" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="新增專案名稱" />
        <button className="btn btn-primary" type="submit">新增</button>
      </form>
      <p className={s.hint}>封存的專案不會出現在今日頁的下拉選單，但舊紀錄和報表都還在。沒有任何紀錄和待辦的專案才能刪除。</p>

      {merge && (() => {
        const c = count(merge.src.id);
        return (
          <Modal title={`把「${merge.src.name}」合併到「${merge.dst.name}」？`} onClose={() => setMerge(null)}>
            <ModalText>
              「{merge.src.name}」的 {c.entries} 筆紀錄、{c.tasks} 筆待辦都會移到「{merge.dst.name}」，
              然後「{merge.src.name}」會被刪除。這個動作無法復原。
            </ModalText>
            <ModalActions>
              <button className="btn btn-ghost" onClick={() => setMerge(null)}>取消</button>
              <button className="btn btn-primary" onClick={() => {
                const m = merge;
                setMerge(null);
                run(() => rpc("merge_projects", { src: m.src.id, dst: m.dst.id }));
              }}>合併</button>
            </ModalActions>
          </Modal>
        );
      })()}
    </section>
  );
}
