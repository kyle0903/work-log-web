// Plain-text forms of a résumé version: copy blocks, comparison, MD export,
// and the 104 paper share them (SPEC §5.3, §8).
import { todayStr } from "@/lib/dates";
import type { Profile, ResumeContent, ResumeVersion, SkillGroup } from "@/lib/types";

/** Fills in what versions saved by earlier formats lack (plain skill list, work by project). */
export function normalizeVersion(v: ResumeVersion): ResumeVersion {
  const c = v.content as unknown as Record<string, unknown>;
  const skills = (c.skills as unknown[]) ?? [];
  const work = (c.work as Record<string, unknown>[]) ?? [];
  return {
    ...v,
    content: {
      ...v.content,
      summary: (c.summary as string) ?? "",
      highlights: (c.highlights as string[]) ?? [],
      tags: (c.tags as string[]) ?? [],
      skills: skills.some((x) => typeof x === "string") ? [{ category: "", items: skills.map(String) }] : (skills as SkillGroup[]),
      work: work.flatMap((w) => "bullets" in w
        ? (w.bullets as { text: string; source_entry_ids: string[] }[]).map((b) => ({ title: String(w.project), ...b }))
        : [w as unknown as ResumeContent["work"][number]]),
    },
  };
}

// ── Dates ───────────────────────────────────────────────────
/** "2026-05" → "2026/5"; empty → "仍在職" / "至今". */
export const month = (m: string, open = "至今") => (m ? `${m.slice(0, 4)}/${Number(m.slice(5))}` : open);
export const period = (start: string, end: string, open = "至今") => `${month(start)}~${month(end, open)}`;

const months = (start: string, end: string) => {
  if (!start) return 0;
  const [y1, m1] = start.split("-").map(Number);
  const [y2, m2] = (end || todayStr().slice(0, 7)).split("-").map(Number);
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1));
};

/** "2年7個月" */
export function duration(start: string, end: string) {
  const n = months(start, end);
  const y = Math.floor(n / 12), m = n % 12;
  return [y && `${y}年`, m && `${m}個月`].filter(Boolean).join("") || "未滿1個月";
}

/** 104's bucket for total experience: "3~4年工作經驗". */
export function totalYears(p: Profile) {
  const n = months(p.current_job.start, "") + p.past_jobs.reduce((sum, j) => sum + months(j.start, j.end), 0);
  const y = Math.floor(n / 12);
  return y ? `${y}~${y + 1}年工作經驗` : "1年以下工作經驗";
}

/** "新北市蘆洲區復興路***" → "新北市蘆洲區" */
export const area = (address: string) => address.match(/^.+?[市縣].+?[區鄉鎮市]/)?.[0] ?? address;

/** 「Python（Django）：RESTful API 設計」 → 「Python（Django）」 */
const skillName = (item: string) => item.split(/[：:]/)[0].trim();

// ── Copy blocks (one per 104 field) ─────────────────────────
/** One line per skill group, skill names only: the header's 「技術背景」. */
export const techBackground = (c: ResumeContent) => c.skills.map((g) => g.items.map(skillName).join("、"));

/** The 104 「自我推薦」 block: summary, tech background, highlights. */
export function introText(c: ResumeContent) {
  return [
    c.summary,
    c.skills.length ? `技術背景\n${techBackground(c).join("\n")}` : "",
    c.highlights.length ? `實務亮點\n${c.highlights.join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

/** The current job's 「工作內容」: intro paragraph, themed points, tags. */
export function workText(c: ResumeContent, intro = "") {
  return [
    intro,
    c.work.map((w) => (w.title ? `${w.title}：` : "") + w.text).join("\n"),
    c.tags.map((t) => `#${t}`).join(" "),
  ].filter(Boolean).join("\n\n");
}

/** 【分類】 then one line per skill; parseSkills reads it back. */
export const skillsText = (c: ResumeContent) =>
  c.skills.map((g) => [g.category && `【${g.category}】`, ...g.items].filter(Boolean).join("\n")).join("\n");

/** The inverse of skillsText, for the edit box. */
export function parseSkills(text: string): SkillGroup[] {
  const groups: SkillGroup[] = [];
  for (const line of text.split("\n")) {
    const head = line.trim().match(/^【(.*)】$/);
    if (head) groups.push({ category: head[1], items: [] });
    else {
      if (!groups.length) groups.push({ category: "", items: [] });
      groups[groups.length - 1].items.push(line);
    }
  }
  return groups;
}

/** Drops empty items and groups before saving. */
export const cleanSkills = (groups: SkillGroup[]) => groups
  .map((g) => ({ category: g.category.trim(), items: g.items.map((x) => x.trim()).filter(Boolean) }))
  .filter((g) => g.items.length);

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

// ── MD export ───────────────────────────────────────────────
export function resumeMd(c: ResumeContent, p: Profile, roleName = "") {
  const { basic: b, current_job: job, job_preferences: pref } = p;
  const kv = (pairs: [string, string][]) => pairs.filter(([, v]) => v).map(([k, v]) => `- ${k}：${v}`);
  const jobBlock = (title: string, company: string, industry: string, place: string, when: string) =>
    `### ${title}｜${company}${industry ? `（${industry}）` : ""}\n${[place, when].filter(Boolean).join("　")}`;

  return [
    `# ${b.name}${b.englishName ? ` ${b.englishName}` : ""}`,
    roleName && `應徵職位：${roleName}`,
    c.summary,
    ...(c.highlights.length ? ["", "**實務亮點**", ...c.highlights.map((h) => `- ${h}`)] : []),
    "", "## 個人資料",
    ...kv([["性別／年齡／兵役", [b.gender, b.age, b.military].filter(Boolean).join("　")], ["就業狀態", b.jobStatus],
      ["手機", b.phone], ["Email", b.email], ["通訊地址", b.address], ["聯絡電話", b.homePhone], ["聯絡方式", b.contactTime],
      ["駕駛執照", b.driverLicense], ["交通工具", b.transport]]),
    "", "## 求職條件",
    ...kv([["希望性質", pref.type], ["上班時段", pref.shift], ["可上班日", pref.startDate], ["希望待遇", pref.salary],
      ["希望地點", pref.locations], ["遠端工作", pref.remote], ["希望職稱", pref.titles], ["希望職類", pref.categories],
      ["工作內容", pref.description]]),
    "", `## 工作經驗（${totalYears(p)}）`,
    jobBlock(job.title, job.company, job.industry, job.location, period(job.start, "", "仍在職")),
    job.intro, "",
    ...c.work.map((w) => `- ${w.title ? `**${w.title}**：` : ""}${w.text}`),
    c.tags.map((t) => `#${t}`).join(" "),
    ...p.past_jobs.flatMap((j) => [
      "", jobBlock(j.title, j.company, j.industry, j.location, `${period(j.start, j.end)}（${duration(j.start, j.end)}）`),
      j.intro, "", ...lines(j.description).map((l) => `- ${l}`), j.tags,
    ]),
    "", "## 專長",
    ...c.skills.flatMap((g) => [g.category && `**${g.category}**`, ...g.items.map((i) => `- ${i}`)]),
    ...(p.side_projects.length ? ["", "## 專案成就", ...p.side_projects.flatMap((x) => [
      "", `### ${x.name}（${period(x.start, x.end)}）`, ...lines(x.description).map((l) => `- ${l}`), x.url,
    ])] : []),
    "", "## 自傳", c.autobiography,
    "", "## 學歷",
    ...p.educations.map((e) => `- ${e.school}　${e.department}　${e.degree}畢業　${period(e.start, e.end)}`),
    ...(p.languages.length ? ["", "## 語文能力", ...p.languages.map((l) =>
      `- ${l.language}：聽/${l.listening}　說/${l.speaking}　讀/${l.reading}　寫/${l.writing}`)] : []),
    ...(p.certificates.length ? ["", "## 資格認證", ...p.certificates.map((x) => `- ${x.name}${x.issuer ? `（${x.issuer}）` : ""}`)] : []),
    "",
  ].join("\n").replace(/\n{3,}/g, "\n\n");
}
