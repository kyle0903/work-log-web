// Dates are local calendar days as "YYYY-MM-DD" strings.

const pad = (n: number) => String(n).padStart(2, "0");

export const fmtDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => fmtDate(new Date());
export const parseDate = (s: string) => new Date(s + "T00:00:00");

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

/** "12 月 9 日 星期三" */
export function longDate(s: string) {
  const d = parseDate(s);
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 星期${WEEKDAYS[d.getDay()]}`;
}

/** "12/9" */
export function shortDate(s: string) {
  const d = parseDate(s);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** "2026/12/9 週三" */
export function historyDate(s: string) {
  const d = parseDate(s);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} 週${WEEKDAYS[d.getDay()]}`;
}
