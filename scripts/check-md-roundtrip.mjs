// Verifies SPEC §7: exporting the data MD and parsing it back loses nothing.
// Read-only — it never writes to the database.
//
//   node --use-system-ca --env-file=.env.local scripts/check-md-roundtrip.mjs
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { toDataMd, parseDataMd, sortTasks } from "../src/lib/md.ts";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const email = (process.env.ALLOWED_EMAILS ?? "").split(",")[0].trim();
const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
const uid = users.users.find((u) => u.email === email)?.id;
assert.ok(uid, `找不到使用者 ${email}`);

const get = async (table, cols) => {
  const { data, error } = await db.from(table).select(cols).eq("user_id", uid);
  if (error) throw error;
  return data;
};
const data = {
  projects: await get("projects", "id,name,color,sort_order,archived"),
  entries: await get("entries", "id,date,position,project_id,detail"),
  tasks: await get("tasks", "id,date,project_id,content,done,entry_id"),
};

// What the database says, in the parser's shape.
const pName = new Map(data.projects.map((p) => [p.id, p.name]));
const expected = new Map();
const day = (d) => expected.get(d) ?? expected.set(d, { date: d, entries: [], tasks: [] }).get(d);
for (const e of [...data.entries].sort((a, b) => a.date.localeCompare(b.date) || a.position - b.position)) {
  day(e.date).entries.push({ project: pName.get(e.project_id), text: e.detail });
}
for (const t of data.tasks) day(t.date).tasks.push({ project: pName.get(t.project_id), content: t.content, done: t.done });
const want = [...expected.values()].sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ ...d, tasks: sortTasks(d.tasks) }));

const md = toDataMd(data);
const { days, warnings } = parseDataMd(md);
assert.deepEqual(warnings, [], "解析時有警告");
assert.deepEqual(days, want);
console.log(`來回一致：${days.length} 天、${data.entries.length} 筆紀錄、${data.tasks.length} 筆待辦，MD 共 ${md.split("\n").length} 行。`);
