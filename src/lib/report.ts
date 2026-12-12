// Aggregations for the reports page (SPEC §5.2).
import type { Entry, Project } from "@/lib/types";

export const monthOf = (date: string) => date.slice(0, 7);

/** "2026 年 12 月" */
export const monthLabel = (m: string) => `${m.slice(0, 4)} 年 ${Number(m.slice(5))} 月`;

const uniq = <T,>(xs: T[]) => [...new Set(xs)];
const daysOf = (list: Entry[]) => uniq(list.map((e) => e.date)).length;

/** Months that have records, oldest first. */
export const monthsOf = (entries: Entry[]) => uniq(entries.map((e) => monthOf(e.date))).sort();

// ── Month × project ─────────────────────────────────────────
export interface MonthRow {
  month: string;
  days: number;                       // dates with any record
  count: number;                      // records
  byProject: Map<string, { days: number; count: number }>;
}

export function monthTable(entries: Entry[], projects: Project[]) {
  const used = new Set(entries.map((e) => e.project_id));
  const cols = projects.filter((p) => used.has(p.id));
  const rows: MonthRow[] = monthsOf(entries).map((month) => {
    const list = entries.filter((e) => monthOf(e.date) === month);
    const byProject = new Map(cols.map((p) => {
      const sub = list.filter((e) => e.project_id === p.id);
      return [p.id, { days: daysOf(sub), count: sub.length }];
    }));
    return { month, days: daysOf(list), count: list.length, byProject };
  });
  return { cols, rows };
}

// ── Project timeline ────────────────────────────────────────
export interface ProjectSpan {
  project: Project;
  first: string;
  last: string;
  days: number;
  count: number;
  dates: string[];   // distinct days with a record, sorted
}

/** Each project's first and last day, in the projects' sort order. */
export function projectSpans(entries: Entry[], projects: Project[]): ProjectSpan[] {
  return projects.flatMap((project) => {
    const list = entries.filter((e) => e.project_id === project.id);
    if (!list.length) return [];
    const dates = uniq(list.map((e) => e.date)).sort();
    return [{ project, first: dates[0], last: dates[dates.length - 1], days: dates.length, count: list.length, dates }];
  });
}
