// One-time import of the Electron app's data — SPEC §4.
//
//   node scripts/migrate-from-electron.mjs --dry-run
//   node --env-file=.env.local scripts/migrate-from-electron.mjs --email you@gmail.com
//
// Reads %APPDATA%\work-log\{work-log.json,tasks.json}. Re-runnable: wipes the
// user's projects/topics/entries/tasks first, then inserts everything again.
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { parseLine, isChore, PALETTE, UNTAGGED } from "./parse.mjs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const email = args[args.indexOf("--email") + 1];
const dir = path.join(process.env.APPDATA ?? "", "work-log");

const records = JSON.parse(fs.readFileSync(path.join(dir, "work-log.json"), "utf8"));
const oldTasks = JSON.parse(fs.readFileSync(path.join(dir, "tasks.json"), "utf8"));

// ── Build rows ────────────────────────────────────────────
const projects = new Map(); // name → row
const topics = new Map();   // `${projectId}\0${name}` → row
function project(name) {
  if (!projects.has(name)) {
    projects.set(name, {
      id: randomUUID(), name, sort_order: projects.size,
      color: PALETTE[projects.size % PALETTE.length],
    });
  }
  return projects.get(name);
}
function topic(projectId, name) {
  const key = `${projectId}\0${name}`;
  if (!topics.has(key)) topics.set(key, { id: randomUUID(), project_id: projectId, name });
  return topics.get(key);
}

const entries = [];
for (const date of Object.keys(records).sort()) {
  const lines = (records[date].done_today || "").split("\n").map((l) => l.trim()).filter(Boolean);
  lines.forEach((line) => {
    const p = parseLine(line);
    if (!p) return;
    const proj = project(p.project ?? UNTAGGED);
    entries.push({
      id: randomUUID(), date, position: 0, project_id: proj.id,
      topic_id: p.topic ? topic(proj.id, p.topic).id : null,
      detail: p.detail, is_chore: isChore(p.topic ? `${p.topic}：${p.detail}` : p.detail),
      _text: p.topic ? `${p.topic}：${p.detail}` : p.detail,
    });
  });
}
// position = order within the day
let lastDate = "", pos = 0;
for (const e of entries) { pos = e.date === lastDate ? pos + 1 : 0; lastDate = e.date; e.position = pos; }

const tasks = oldTasks.map((t) => {
  const proj = project(t.project || UNTAGGED);
  const match = t.done
    ? entries.find((e) => e.date === t.date && e.project_id === proj.id && e._text === t.content.trim())
    : undefined;
  return { id: randomUUID(), date: t.date, project_id: proj.id, content: t.content, done: !!t.done, entry_id: match?.id ?? null };
});

// ── Report ────────────────────────────────────────────────
const days = new Set(entries.map((e) => e.date));
console.log(`天數 ${days.size}（來源 ${Object.keys(records).length}）、紀錄 ${entries.length} 筆（雜務 ${entries.filter((e) => e.is_chore).length}）`);
console.log(`專案 ${projects.size}：${[...projects.keys()].join("、")}`);
console.log(`主題 ${topics.size}、待辦 ${tasks.length}（來源 ${oldTasks.length}，完成且對到紀錄 ${tasks.filter((t) => t.entry_id).length}）`);

if (dryRun) {
  const sample = [...days].slice(-2);
  for (const d of sample) {
    console.log(`\n── ${d}`);
    console.log("舊：" + records[d].done_today.split("\n").join("\n    "));
    for (const e of entries.filter((x) => x.date === d)) {
      const pn = [...projects.values()].find((p) => p.id === e.project_id).name;
      console.log(`新：[${pn}] ${e._text}${e.is_chore ? "（雜務）" : ""}`);
    }
  }
  process.exit(0);
}

// ── Write ─────────────────────────────────────────────────
if (!email) throw new Error("需要 --email <登入用的 Google 帳號>");
const { createClient } = await import("@supabase/supabase-js");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const { data: users, error: uErr } = await db.auth.admin.listUsers({ perPage: 1000 });
if (uErr) throw uErr;
const user = users.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
if (!user) throw new Error(`找不到 ${email}，請先在網頁上用這個帳號登入一次`);
const uid = user.id;

for (const table of ["tasks", "entries", "topic_skills", "topics", "projects"]) {
  const { error } = await db.from(table).delete().eq("user_id", uid);
  if (error) throw error;
}
async function insert(table, rows) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).insert(rows.slice(i, i + 500).map((r) => ({ ...r, user_id: uid })));
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}
await insert("projects", [...projects.values()]);
await insert("topics", [...topics.values()]);
await insert("entries", entries.map(({ _text, ...e }) => e));
await insert("tasks", tasks);
console.log("完成。");
