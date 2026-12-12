// Read-only export for an AI agent (README「AI agent 怎麼讀取資料」): token
// check, query parsing, building the payload and its Markdown form. No Next or
// Supabase imports here, so `npm test` runs it directly under Node.
// Relative imports with .ts extensions keep it loadable without a bundler.
import { createHash, timingSafeEqual } from "node:crypto";
import { maskClients } from "./mask-clients.ts";
import type { ClientAlias, Entry, Profile, Project, TargetRole, Task } from "./types.ts";

/** "Today" is a Taiwan calendar day, whatever time zone the server runs in. */
export const TIME_ZONE = "Asia/Taipei";
export const DEFAULT_DAYS = 30;
export const MAX_DAYS = 366;
export const UPCOMING_DAYS = 7;
export const MAX_OVERDUE = 50;

// ── Token ───────────────────────────────────────────────────
/**
 * Constant-time comparison. Both sides are hashed first so their lengths
 * match and the time taken says nothing about the token. An unset or short
 * EXPORT_TOKEN disables the export.
 */
export function tokenMatches(given: string, expected: string | undefined) {
  if (!expected || expected.length < 32) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/** The token segment of an export path ("/api/export/<token>/resume"), or null for other paths. */
export function exportToken(path: string) {
  return path.match(/^\/api\/export\/([^/]*)/)?.[1] ?? null;
}

// ── Dates ───────────────────────────────────────────────────
export function todayIn(timeZone = TIME_ZONE, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A real calendar day in YYYY-MM-DD (2026-02-30 and 2026-13-01 are not). */
const isDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && addDays(s, 0) === s;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

// ── Query ───────────────────────────────────────────────────
export interface ExportQuery {
  since: string;
  until: string;
  format: "json" | "md";
}

/** since/until default to the last 30 days ending today; at most 366 days. */
export function parseQuery(params: URLSearchParams, today: string): ExportQuery | { error: string } {
  const since = params.get("since") ?? "";
  const until = params.get("until") ?? "";
  for (const [name, value] of [["since", since], ["until", until]]) {
    if (value && !isDate(value)) return { error: `${name} must be YYYY-MM-DD` };
  }
  const end = until || today;
  const start = since || addDays(end, -(DEFAULT_DAYS - 1));
  if (start > end) return { error: "since must not be after until" };
  if (daysBetween(start, end) + 1 > MAX_DAYS) return { error: `at most ${MAX_DAYS} days per request` };

  const format = params.get("format") ?? "json";
  if (format !== "json" && format !== "md") return { error: "format must be json or md" };
  return { since: start, until: end, format };
}

// ── Payload ─────────────────────────────────────────────────
export interface ExportTask { date: string; project: string; content: string }
export interface ExportEntry { date: string; project: string; task: string } // 「結論：…」 marks a conclusion

export interface ExportData {
  generated_at: string;
  today: string;
  time_zone: string;
  range: { since: string; until: string };
  tasks: { overdue: ExportTask[]; today: ExportTask[]; upcoming: ExportTask[] };
  entries: ExportEntry[];
}

export interface ExportSource {
  projects: Pick<Project, "id" | "name">[];
  entries: Pick<Entry, "date" | "position" | "project_id" | "detail">[];
  tasks: Pick<Task, "date" | "project_id" | "content" | "done">[];
  aliases: Pick<ClientAlias, "name" | "alias">[];
}

const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;

/**
 * Whether a dotted quad looks like a host address rather than a version
 * number ("5.3.0.2"): a private range, or any part with three digits.
 */
export function looksLikeIp(s: string) {
  const [a, b, ...rest] = s.split(".").map(Number);
  if ([a, b, ...rest].some((n) => n > 255)) return false;
  const isPrivate = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  return isPrivate || s.split(".").some((part) => part.length === 3);
}

export const maskIps = (text: string) => text.replace(IPV4, (m) => (looksLikeIp(m) ? "某 IP" : m));

/**
 * Builds what the agent reads: open tasks (overdue, today, the next 7 days)
 * and the records in range. Client names become their aliases (as when
 * sending records to the résumé AI) and host IPs become 「某 IP」.
 */
export function buildExport(src: ExportSource, query: ExportQuery, today: string, now = new Date()): ExportData {
  const projectName = new Map(src.projects.map((p) => [p.id, p.name]));
  const task = (t: ExportSource["tasks"][number]): ExportTask =>
    ({ date: t.date, project: projectName.get(t.project_id) ?? "", content: t.content });

  const open = src.tasks.filter((t) => !t.done).sort((a, b) => a.date.localeCompare(b.date));
  const horizon = addDays(today, UPCOMING_DAYS);

  const data: ExportData = {
    generated_at: now.toISOString(),
    today,
    time_zone: TIME_ZONE,
    range: { since: query.since, until: query.until },
    tasks: {
      overdue: open.filter((t) => t.date < today).slice(-MAX_OVERDUE).reverse().map(task),
      today: open.filter((t) => t.date === today).map(task),
      upcoming: open.filter((t) => t.date > today && t.date <= horizon).map(task),
    },
    entries: src.entries
      .filter((e) => e.date >= query.since && e.date <= query.until)
      .sort((a, b) => a.date.localeCompare(b.date) || a.position - b.position)
      .map((e) => ({ date: e.date, project: projectName.get(e.project_id) ?? "", task: e.detail })),
  };
  const masked = maskClients(data, src.aliases);
  return JSON.parse(maskIps(JSON.stringify(masked))) as ExportData;
}

// ── Markdown ────────────────────────────────────────────────
const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
const weekday = (date: string) => WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];

/** Easy for an LLM to read: open tasks first, then records grouped by day. */
export function toMarkdown(d: ExportData) {
  const taskLine = (t: ExportTask, withDate: boolean) => `- ${withDate ? `${t.date} ` : ""}[${t.project}] ${t.content}`;
  const taskBlock = (title: string, list: ExportTask[], withDate: boolean) =>
    [`### ${title}（${list.length}）`, ...(list.length ? list.map((t) => taskLine(t, withDate)) : ["- 無"]), ""];

  const days = [...new Set(d.entries.map((e) => e.date))].reverse(); // newest first
  return [
    "# 工作紀錄匯出",
    "",
    `- 今天：${d.today}（週${weekday(d.today)}，${d.time_zone}）`,
    `- 紀錄範圍：${d.range.since} ~ ${d.range.until}`,
    `- 產生時間：${d.generated_at}`,
    "",
    "## 待辦（未完成）",
    "",
    ...taskBlock("過期未完成", d.tasks.overdue, true),
    ...taskBlock("今天", d.tasks.today, false),
    ...taskBlock(`未來 ${UPCOMING_DAYS} 天`, d.tasks.upcoming, true),
    "## 已完成的工作紀錄",
    "",
    ...(days.length ? days.flatMap((day) => [
      `### ${day}（週${weekday(day)}）`,
      ...d.entries.filter((e) => e.date === day).map((e) => `- [${e.project}] ${e.task}`),
      "",
    ]) : ["- 這段期間沒有紀錄", ""]),
  ].join("\n");
}

/** Job preferences and target roles, for matching job ads. Empty fields say 未填 so the agent knows. */
export function preferencesMd(pref: Profile["job_preferences"], roles: Pick<TargetRole, "name" | "focus">[]) {
  const item = (label: string, value: string) => `- ${label}：${value.trim() || "（未填）"}`;
  return [
    "# 求職條件",
    "",
    item("職位方向", [pref.titles, pref.categories && `（職類：${pref.categories}）`].filter(Boolean).join("")),
    item("希望的工作內容", pref.description),
    item("團隊類型", pref.teamType),
    item("遠端程度", pref.remote),
    item("公司類型", pref.companyType),
    item("地點", pref.locations),
    item("薪資範圍", pref.salary),
    item("工作性質", [pref.type, pref.shift].filter(Boolean).join("、")),
    item("可上班日", pref.startDate),
    item("不考慮的條件", pref.exclusions),
    "",
    "## 目標職位",
    "",
    ...(roles.length ? roles.map((r) => `- ${r.name}${r.focus ? `：${r.focus}` : ""}`) : ["- （未設定）"]),
    "",
  ].join("\n");
}

/** Headers every export response carries. */
export const exportHeaders = (contentType: string) => ({
  "Content-Type": contentType,
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
});
