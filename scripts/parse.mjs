// Line parsing for the migration script. The app's MD import (SPEC §7) must
// follow the same rules.

export const UNTAGGED = "未分類";
export const PALETTE = ["sage", "apricot", "lavender", "mist", "rose"];

// Process chores (opening MRs, merging, writing tickets) — same rules as the
// Electron exporter. "開發…單" is real work and must not match.
const CHORE = [/\bMR\b/i, /merge/i, /jira\s*單/i, /^(?!開發)(寫|開|填寫|關掉|完成).*單$/];
export const isChore = (text) => CHORE.some((re) => re.test(text));

// "1. [專案] 主題：細節 (2h)" → { project, topic, detail }. The hours suffix is
// dropped (SPEC §1: no hours). Returns null for an empty line.
export function parseLine(line) {
  const m = line.match(/^\d+\.\s*\[([^\]]*)\]\s*(.*)$/);
  let text = m ? m[2].trim() : line.replace(/^\d+\.\s*/, "").trim();
  text = text.replace(/\s*\(\d+(?:\.\d+)?h\)$/, "").trim();
  if (!text) return null;
  const i = text.indexOf("：");
  return {
    project: m?.[1].trim() || null,
    topic: i > 0 ? text.slice(0, i).trim() : null,
    detail: i > 0 ? text.slice(i + 1).trim() : text,
  };
}
