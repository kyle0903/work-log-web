// Data MD (SPEC §7): the lossless, two-way export/import format.
//
//   # 工作日誌
//
//   ## 2026-12-08
//   1. [專案管理] 整理會議記錄
//   2. [SAFE3] 結論：匯出速度提升 48 倍
//
//   ### 待辦
//   - [x] [專案管理] 整理會議記錄
//   - [ ] [SAFE3] 開發Log轉拋顯示問題
//
// No runtime imports, so scripts/check-md-roundtrip.mjs can load this file
// directly with Node.
import type { Entry, Project, Task } from "./types";

export interface MdEntry { project: string | null; text: string }
export interface MdTask { project: string | null; content: string; done: boolean }
export interface MdDay { date: string; entries: MdEntry[]; tasks: MdTask[] }

// ── Export ──────────────────────────────────────────────────
export function toDataMd(data: { projects: Project[]; entries: Entry[]; tasks: Task[] }): string {
  const projectName = new Map(data.projects.map((p) => [p.id, p.name]));
  const dates = [...new Set([...data.entries.map((e) => e.date), ...data.tasks.map((t) => t.date)])].sort();

  const out = ["# 工作日誌", ""];
  for (const date of dates) {
    out.push(`## ${date}`);
    const entries = data.entries.filter((e) => e.date === date).sort((a, b) => a.position - b.position);
    entries.forEach((e, i) => out.push(`${i + 1}. [${projectName.get(e.project_id)}] ${e.detail}`));
    const tasks = sortTasks(data.tasks.filter((t) => t.date === date).map((t) => ({
      project: projectName.get(t.project_id) ?? null, content: t.content, done: t.done,
    })));
    if (tasks.length) {
      if (entries.length) out.push("");
      out.push("### 待辦");
      for (const t of tasks) out.push(`- [${t.done ? "x" : " "}] [${t.project}] ${t.content}`);
    }
    out.push("");
  }
  return out.join("\n");
}

/** Done first, then by content — a stable order for export and comparison. */
export const sortTasks = (tasks: MdTask[]) =>
  [...tasks].sort((a, b) => Number(b.done) - Number(a.done) || a.content.localeCompare(b.content));

// ── Import ──────────────────────────────────────────────────
const DAY = /^##\s+(\d{4}-\d{2}-\d{2})\s*$/;
const ENTRY = /^\d+\.\s*(?:\[([^\]]*)\])?\s*(.*)$/;
const TASK = /^[-*]\s+\[([ xX])\]\s*(?:\[([^\]]*)\])?\s*(.*)$/;
const FLAG = /\s*<!--\s*(chore|not-chore)\s*-->\s*$/; // older exports marked chores; ignored now
const HOURS = /\s*\(\d+(?:\.\d+)?h\)$/; // old Electron records end with "(2h)"

export function parseDataMd(text: string): { days: MdDay[]; warnings: string[] } {
  const days = new Map<string, MdDay>();
  const warnings: string[] = [];
  let day: MdDay | null = null;
  let inTasks = false;

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || /^#\s/.test(line)) return;
    const d = line.match(DAY);
    if (d) {
      day = days.get(d[1]) ?? { date: d[1], entries: [], tasks: [] };
      days.set(d[1], day);
      inTasks = false;
      return;
    }
    if (/^###\s*待辦\s*$/.test(line)) { inTasks = true; return; }
    if (!day) { warnings.push(`第 ${i + 1} 行不在任何日期底下，已略過：${line}`); return; }

    const t = line.match(TASK);
    if (inTasks && t) {
      const content = t[3].trim();
      if (content) day.tasks.push({ project: t[2]?.trim() || null, content, done: t[1] !== " " });
      return;
    }
    const e = line.match(ENTRY);
    if (!inTasks && e) {
      let body = e[2];
      const flag = body.match(FLAG);
      if (flag) body = body.slice(0, flag.index);
      body = body.replace(HOURS, "").trim();
      if (body) day.entries.push({ project: e[1]?.trim() || null, text: body });
      return;
    }
    warnings.push(`第 ${i + 1} 行看不懂，已略過：${line}`);
  });

  return { days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)), warnings };
}
