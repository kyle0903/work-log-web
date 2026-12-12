// npm test — the agent export: token check, date range, masking, Markdown.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays, buildExport, exportToken, maskIps, parseQuery, preferencesMd, todayIn, tokenMatches, toMarkdown, type ExportSource,
} from "./export.ts";

const TOKEN = "a".repeat(64);
const TODAY = "2026-12-11";

const source = (): ExportSource => ({
  projects: [{ id: "p1", name: "SAFE3" }, { id: "p2", name: "Grok解析" }],
  entries: [
    { date: "2026-12-10", position: 0, project_id: "p1", detail: "解決匯出太慢問題" },
    { date: "2026-12-10", position: 1, project_id: "p1", detail: "結論：匯出速度提升 48 倍" },
    { date: "2026-12-01", position: 0, project_id: "p2", detail: "第一金vCenter解析：連到 10.16.43.170 測試" },
    { date: "2026-10-01", position: 0, project_id: "p1", detail: "理解問題" },
  ],
  tasks: [
    { date: "2026-12-03", project_id: "p1", content: "FC升級包：測試", done: false },
    { date: "2026-12-11", project_id: "p1", content: "Nginx升級：驗證", done: false },
    { date: "2026-12-11", project_id: "p1", content: "已完成的事", done: true },
    { date: "2026-12-15", project_id: "p2", content: "第一金：交付解析包", done: false },
    { date: "2026-12-30", project_id: "p2", content: "太遠的事", done: false },
  ],
  aliases: [{ name: "第一金", alias: "金融業客戶" }],
});

const query = (qs = "") => {
  const q = parseQuery(new URLSearchParams(qs), TODAY);
  assert.ok(!("error" in q), JSON.stringify(q));
  return q;
};

// ── Token: anything but the exact token means 404 ──
test("token: only the exact token matches", () => {
  assert.equal(tokenMatches(TOKEN, TOKEN), true);
  assert.equal(tokenMatches(TOKEN.slice(1), TOKEN), false);
  assert.equal(tokenMatches(`${TOKEN}x`, TOKEN), false);
  assert.equal(tokenMatches("", TOKEN), false);
});

test("token: taken from the first segment after /api/export/", () => {
  assert.equal(exportToken(`/api/export/${TOKEN}`), TOKEN);
  assert.equal(exportToken(`/api/export/${TOKEN}/resume`), TOKEN);
  assert.equal(exportToken("/api/export/"), "");
  assert.equal(exportToken("/api/resume"), null);
});

test("token: an unset or short EXPORT_TOKEN disables the export", () => {
  assert.equal(tokenMatches("", undefined), false);
  assert.equal(tokenMatches("", ""), false);
  assert.equal(tokenMatches("short", "short"), false);
});

// ── Dates ──
test("today is the Taiwan calendar day, even late in the UTC day", () => {
  assert.equal(todayIn("Asia/Taipei", new Date("2026-12-10T17:00:00Z")), "2026-12-11");
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
});

test("range defaults to the last 30 days ending today", () => {
  assert.deepEqual([query().since, query().until], ["2026-11-12", TODAY]);
  assert.deepEqual([query("since=2026-12-01").since, query("since=2026-12-01").until], ["2026-12-01", TODAY]);
  assert.deepEqual([query("until=2026-10-31").since, query("until=2026-10-31").until], ["2026-10-02", "2026-10-31"]);
});

test("bad ranges are rejected", () => {
  for (const qs of ["since=2026-13-01", "since=2026-02-30", "since=12/01", "since=2026-12-10&until=2026-12-01",
    "since=2024-01-01&until=2026-12-01", "format=xml"]) {
    assert.ok("error" in parseQuery(new URLSearchParams(qs), TODAY), qs);
  }
});

test("entries are filtered by date, in day and position order", () => {
  const all = buildExport(source(), query("since=2026-12-01&until=2026-12-10"), TODAY).entries;
  assert.deepEqual(all.map((e) => e.date), ["2026-12-01", "2026-12-10", "2026-12-10"]);
  assert.deepEqual(all.slice(1).map((e) => e.task), ["解決匯出太慢問題", "結論：匯出速度提升 48 倍"]);
});

test("open tasks split into overdue, today and the next 7 days", () => {
  const { tasks } = buildExport(source(), query(), TODAY);
  assert.deepEqual(tasks.overdue.map((t) => t.date), ["2026-12-03"]);
  assert.deepEqual(tasks.today.map((t) => t.content), ["Nginx升級：驗證"]);
  assert.deepEqual(tasks.upcoming.map((t) => t.date), ["2026-12-15"]);
});

// ── Masking ──
test("client names become aliases and IPs become 某 IP, in entries and tasks", () => {
  const data = buildExport(source(), query(), TODAY);
  const json = JSON.stringify(data);
  assert.ok(!json.includes("第一金"));
  assert.ok(!json.includes("10.16.43.170"));
  assert.equal(data.entries[0].task, "金融業客戶vCenter解析：連到 某 IP 測試");
  assert.equal(data.tasks.upcoming[0].content, "金融業客戶：交付解析包");
});

test("IPs are masked but version numbers are not", () => {
  for (const ip of ["10.16.43.170", "172.20.1.5", "192.168.0.1", "8.8.8.100"]) assert.equal(maskIps(`連到 ${ip}`), "連到 某 IP", ip);
  for (const v of ["5.3.0.2", "4.1.0.6", "1.31.0.1"]) assert.equal(maskIps(`版本 ${v}`), `版本 ${v}`, v);
});

// ── Markdown ──
test("markdown: tasks first, then records grouped by day, newest first", () => {
  const md = toMarkdown(buildExport(source(), query(), TODAY));
  assert.match(md, /^# 工作紀錄匯出/);
  assert.match(md, /- 今天：2026-12-11（週五，Asia\/Taipei）/);
  assert.match(md, /### 過期未完成（1）\n- 2026-12-03 \[SAFE3\] FC升級包：測試/);
  assert.match(md, /### 今天（1）\n- \[SAFE3\] Nginx升級：驗證/);
  assert.match(md, /### 未來 7 天（1）\n- 2026-12-15 \[Grok解析\] 金融業客戶：交付解析包/);
  assert.ok(md.indexOf("### 2026-12-10（週四）") < md.indexOf("### 2026-12-01（週二）"));
  assert.match(md, /### 2026-12-10（週四）\n- \[SAFE3\] 解決匯出太慢問題\n- \[SAFE3\] 結論：匯出速度提升 48 倍\n/);
});

test("markdown: empty sections still say so", () => {
  const empty = { ...source(), entries: [], tasks: [] };
  const md = toMarkdown(buildExport(empty, query(), TODAY));
  assert.match(md, /### 今天（0）\n- 無/);
  assert.match(md, /- 這段期間沒有紀錄/);
});

test("preferences: every item listed, empty ones marked 未填", () => {
  const md = preferencesMd({
    type: "全職工作", shift: "日班", startDate: "", salary: "面議", locations: "台北市", remote: "對遠端工作有意願",
    titles: "後端工程師", categories: "軟體工程師", description: "", teamType: "", companyType: "產品公司", exclusions: "",
  }, [{ name: "後端工程師", focus: "後端效能" }]);
  for (const label of ["職位方向", "團隊類型", "遠端程度", "公司類型", "地點", "薪資範圍", "不考慮的條件"]) {
    assert.match(md, new RegExp(`- ${label}：`), label);
  }
  assert.match(md, /- 職位方向：後端工程師（職類：軟體工程師）/);
  assert.match(md, /- 團隊類型：（未填）/);
  assert.match(md, /- 後端工程師：後端效能/);
});
