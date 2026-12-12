// Data access for the pages. Runs in the browser; RLS limits every query to
// the signed-in user's rows, and user_id defaults to auth.uid() on insert.
import { createClient } from "@/lib/supabase/client";
import { oneLine } from "@/lib/entry-text";
import { normalizeVersion } from "@/lib/resume";
import { normalizeProfile, PROFILE_COLUMNS } from "@/lib/profile";
import type {
  ClientAlias, Entry, PaletteKey, Profile, Project, ResumeLanguage, ResumeVersion, Skill, Task, TargetRole,
} from "@/lib/types";
import type { MdDay } from "@/lib/md";

// Created on first use so importing this module during SSR does nothing.
let client: ReturnType<typeof createClient> | null = null;
const db = () => (client ??= createClient());

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function loadAll() {
  const [projects, entries, tasks] = await Promise.all([
    db().from("projects").select("id,name,color,sort_order,archived").order("sort_order"),
    db().from("entries").select("id,date,position,project_id,detail").order("date").order("position"),
    db().from("tasks").select("id,date,project_id,content,done,entry_id"),
  ]);
  return {
    projects: check(projects) as Project[],
    entries: check(entries) as Entry[],
    tasks: check(tasks) as Task[],
  };
}

// ── Day rows ────────────────────────────────────────────────
/** One editable line of 今天做了什麼. `id` is set once it has been saved. */
export interface DayRow {
  key: string;
  id?: string;
  projectId: string;
  text: string;
  taskId?: string;       // the agenda task this row came from
}

export const blankRow = (projectId = ""): DayRow => ({ key: crypto.randomUUID(), projectId, text: "" });

/**
 * Replace the saved rows of `date` with `rows` (already validated: every row
 * has a project and text). Keeps entry ids so task links survive, and links
 * rows that came from a task to their entry. Tasks whose entry was deleted go
 * back to not-done.
 */
export async function saveDay(date: string, rows: DayRow[], before: Entry[]) {
  // Entries removed from the day: un-check their tasks, then delete them.
  const keep = new Set(rows.map((r) => r.id).filter(Boolean));
  const removed = before.filter((e) => !keep.has(e.id)).map((e) => e.id);
  if (removed.length) {
    check(await db().from("tasks").update({ done: false, entry_id: null }).in("entry_id", removed));
    check(await db().from("entries").delete().in("id", removed));
  }

  const now = new Date().toISOString();
  const upserts = rows.map((r, i) => ({
    id: r.id ?? crypto.randomUUID(),
    date,
    position: i,
    project_id: r.projectId,
    detail: oneLine(r.text),
    updated_at: now,
  }));
  if (upserts.length) check(await db().from("entries").upsert(upserts));

  // Rows ticked off from the agenda: the task is done and points at its entry.
  for (const [i, r] of rows.entries()) {
    if (!r.taskId) continue;
    check(await db().from("tasks").update({
      done: true, date, entry_id: upserts[i].id, project_id: r.projectId, content: upserts[i].detail,
    }).eq("id", r.taskId));
  }
}

// ── Tasks ───────────────────────────────────────────────────
export async function insertTask(t: Omit<Task, "id" | "entry_id" | "done"> & { done?: boolean }) {
  return check(await db().from("tasks").insert({ ...t, done: t.done ?? false }).select().single()) as Task;
}

export async function updateTask(id: string, patch: Partial<Omit<Task, "id">>) {
  check(await db().from("tasks").update(patch).eq("id", id));
}

export async function deleteTask(id: string) {
  check(await db().from("tasks").delete().eq("id", id));
}

// ── Manage page ─────────────────────────────────────────────
export async function loadManage() {
  const [base, skills, clients] = await Promise.all([
    loadAll(),
    db().from("skills").select("id,name,aliases").order("name"),
    db().from("client_aliases").select("id,name,alias,enabled").order("name"),
  ]);
  return {
    ...base,
    skills: check(skills) as Skill[],
    clients: check(clients) as ClientAlias[],
  };
}
export type ManageData = Awaited<ReturnType<typeof loadManage>>;

type Table = "projects" | "skills" | "client_aliases";
export async function insertRow(table: Table, row: Record<string, unknown>) {
  check(await db().from(table).insert(row));
}
export async function updateRow(table: Table, id: string, patch: Record<string, unknown>) {
  check(await db().from(table).update(patch).eq("id", id));
}
export async function deleteRow(table: Table, id: string) {
  check(await db().from(table).delete().eq("id", id));
}

/** supabase/migrations/0003_merge_functions.sql — runs as one transaction. */
export async function rpc(fn: "merge_projects", args: Record<string, string>) {
  check(await db().rpc(fn, args));
}

// ── Profile page ────────────────────────────────────────────
/** The profile (defaults filled in), the target roles, and the sign-in email. */
export async function loadProfile() {
  const [profile, roles, user] = await Promise.all([
    db().from("profile").select(PROFILE_COLUMNS).maybeSingle(),
    db().from("target_roles").select("id,name,focus,tone,length").order("name"),
    db().auth.getUser(),
  ]);
  return {
    profile: normalizeProfile(check(profile) as Partial<Profile> | null),
    roles: check(roles) as TargetRole[],
    email: user.data.user?.email ?? "",
  };
}

/** Saves the profile row and replaces the target roles with `roles`. */
export async function saveProfile(profile: Profile, roles: TargetRole[], before: TargetRole[]) {
  check(await db().from("profile").upsert(profile, { onConflict: "user_id" }));
  const keep = new Set(roles.map((r) => r.id));
  const removed = before.filter((r) => !keep.has(r.id)).map((r) => r.id);
  if (removed.length) check(await db().from("target_roles").delete().in("id", removed));
  if (roles.length) check(await db().from("target_roles").upsert(roles));
}

// ── Résumé page ─────────────────────────────────────────────
const VERSION_COLUMNS = "id,target_role_id,created_at,source_topic_ids,content,note";

export async function loadResume() {
  const [base, profile, versions] = await Promise.all([
    loadAll(),
    loadProfile(),
    db().from("resume_versions").select(VERSION_COLUMNS).order("created_at", { ascending: false }),
  ]);
  return {
    ...base, profile: profile.profile, roles: profile.roles,
    versions: (check(versions) as ResumeVersion[]).map(normalizeVersion),
  };
}
export type ResumeData = Awaited<ReturnType<typeof loadResume>>;

/** Asks the server to generate a résumé; it is saved as a new version. */
export async function generateResume(body: { roleId: string | null; entryIds: string[]; language: ResumeLanguage }) {
  const res = await fetch("/api/resume", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({ error: `伺服器錯誤（${res.status}）` }));
  if (!res.ok) throw new Error(json.error ?? `伺服器錯誤（${res.status}）`);
  return json as ResumeVersion;
}

export async function insertResumeVersion(v: Omit<ResumeVersion, "id" | "created_at">) {
  return check(await db().from("resume_versions").insert(v).select(VERSION_COLUMNS).single()) as ResumeVersion;
}

export async function deleteResumeVersion(id: string) {
  check(await db().from("resume_versions").delete().eq("id", id));
}

export async function loadResumeVersion(id: string) {
  const [version, profile] = await Promise.all([
    db().from("resume_versions").select(VERSION_COLUMNS).eq("id", id).maybeSingle(),
    loadProfile(),
  ]);
  const v = check(version) as ResumeVersion | null;
  return { version: v && normalizeVersion(v), profile: profile.profile, roles: profile.roles };
}

export const PALETTE: PaletteKey[] =["sage", "apricot", "lavender", "mist", "rose"];
export const UNTAGGED = "未分類";

/**
 * Data MD import (SPEC §7): every day in the file replaces that day's entries
 * and tasks. Missing projects are created. Done tasks are linked to the entry
 * with the same project and text, as the migration does.
 */
export async function importDays(days: MdDay[], data: { projects: Project[] }) {
  // Projects
  const projectId = new Map(data.projects.map((p) => [p.name, p.id]));
  const names = new Set(days.flatMap((d) => [...d.entries, ...d.tasks].map((x) => x.project ?? UNTAGGED)));
  const newProjects = [...names].filter((n) => !projectId.has(n));
  if (newProjects.length) {
    const base = data.projects.length;
    const created = check(await db().from("projects").insert(newProjects.map((name, i) => ({
      name, color: PALETTE[(base + i) % PALETTE.length], sort_order: base + i,
    }))).select("id,name")) as { id: string; name: string }[];
    for (const p of created) projectId.set(p.name, p.id);
  }

  // Replace the days
  const dates = days.map((d) => d.date);
  for (let i = 0; i < dates.length; i += 200) {
    const chunk = dates.slice(i, i + 200);
    check(await db().from("tasks").delete().in("date", chunk));
    check(await db().from("entries").delete().in("date", chunk));
  }

  const entries: Record<string, unknown>[] = [];
  const tasks: Record<string, unknown>[] = [];
  for (const d of days) {
    const ids = d.entries.map((e, i) => {
      const pid = projectId.get(e.project ?? UNTAGGED)!;
      const id = crypto.randomUUID();
      entries.push({ id, date: d.date, position: i, project_id: pid, detail: oneLine(e.text) });
      return { id, pid, text: e.text };
    });
    const used = new Set<string>();
    for (const t of d.tasks) {
      const pid = projectId.get(t.project ?? UNTAGGED)!;
      const match = t.done ? ids.find((x) => !used.has(x.id) && x.pid === pid && x.text === t.content) : undefined;
      if (match) used.add(match.id);
      tasks.push({ date: d.date, project_id: pid, content: t.content, done: t.done, entry_id: match?.id ?? null });
    }
  }
  for (let i = 0; i < entries.length; i += 500) check(await db().from("entries").insert(entries.slice(i, i + 500)));
  for (let i = 0; i < tasks.length; i += 500) check(await db().from("tasks").insert(tasks.slice(i, i + 500)));
}
