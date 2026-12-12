"use client";

import { useEffect, useState } from "react";
import { loadManage, type ManageData } from "@/lib/data";
import { shortDate } from "@/lib/dates";
import { monthLabel, monthOf, monthsOf, monthTable, projectSpans } from "@/lib/report";
import { MonthList } from "@/components/MonthList";
import s from "./reports.module.css";

const TABS = [
  { id: "month", label: "單月清單" },
  { id: "table", label: "月份 × 專案" },
  { id: "timeline", label: "專案時間軸" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function Reports() {
  const [tab, setTab] = useState<TabId>("month");
  const [data, setData] = useState<ManageData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    loadManage().then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);

  return (
    <div className={s.page}>
      <h1 className={`${s.title} rise`}>報表</h1>

      <div className={`${s.tabs} rise`} role="tablist" style={{ "--d": ".05s" } as React.CSSProperties}>
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? s.tabOn : s.tab} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className={s.error} role="alert">{error}</p>}

      <div key={tab} className="rise" style={{ "--d": ".1s" } as React.CSSProperties}>
        {!data ? <p className={s.muted}>載入中…</p>
          : tab === "month" ? <MonthPanel data={data} />
          : tab === "table" ? <TablePanel data={data} />
          : <TimelinePanel data={data} />}
      </div>
    </div>
  );
}

// ── 單月清單 ────────────────────────────────────────────────
function MonthPanel({ data }: { data: ManageData }) {
  const months = monthsOf(data.entries).reverse();
  const [month, setMonth] = useState(months[0] ?? "");
  if (!months.length) return <p className={s.muted}>還沒有紀錄。</p>;

  return (
    <section className={s.card}>
      <div className={s.filters}>
        <select className={s.select} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="月份">
          {months.map((m) => {
            const all = data.entries.filter((e) => monthOf(e.date) === m);
            const days = new Set(all.map((e) => e.date)).size;
            return <option key={m} value={m}>{monthLabel(m)}（{all.length} 件 · {days} 天）</option>;
          })}
        </select>
        <span className={s.muted}>依專案列出每一筆紀錄；粗體是結論。</span>
      </div>
      <MonthList month={month} entries={data.entries} projects={data.projects} />
    </section>
  );
}

// ── 月份 × 專案 ─────────────────────────────────────────────
function TablePanel({ data }: { data: ManageData }) {
  const [mode, setMode] = useState<"days" | "count">("days");
  const { cols, rows } = monthTable(data.entries, data.projects);
  if (!rows.length) return <p className={s.muted}>還沒有紀錄。</p>;

  return (
    <section className={s.card}>
      <div className={s.filters}>
        <div className={s.toggle} role="group" aria-label="顯示">
          <button className={mode === "days" ? s.tabOn : s.tab} onClick={() => setMode("days")}>天數</button>
          <button className={mode === "count" ? s.tabOn : s.tab} onClick={() => setMode("count")}>件數</button>
        </div>
        <span className={s.muted}>
          {mode === "days"
            ? "工作天數＝當月有紀錄的日期數；專案欄是該專案有紀錄的日期數，同一天做了多個專案會各算一天。"
            : "件數是紀錄的筆數。"}
        </span>
      </div>
      <div className={s.scroll}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>月份</th>
              <th>{mode === "days" ? "工作天數" : "件數"}</th>
              {cols.map((p) => (
                <th key={p.id}>
                  <span className={s.colHead}>
                    <span className={s.dot} style={{ background: `var(--${p.color}-ink)` }} aria-hidden="true" />
                    {p.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <td>{monthLabel(r.month)}</td>
                <td className={s.num}><strong>{mode === "days" ? r.days : r.count}</strong></td>
                {cols.map((p) => {
                  const n = r.byProject.get(p.id)![mode];
                  return <td key={p.id} className={n ? s.num : `${s.num} ${s.zero}`}>{n || "–"}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ── 專案時間軸 ──────────────────────────────────────────────
const dayNum = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000;

/** Consecutive days merged into [first, last] runs. */
function runs(dates: string[]) {
  const out: [string, string][] = [];
  for (const d of dates) {
    const prev = out[out.length - 1];
    if (prev && dayNum(d) === dayNum(prev[1]) + 1) prev[1] = d;
    else out.push([d, d]);
  }
  return out;
}

function TimelinePanel({ data }: { data: ManageData }) {
  const spans = projectSpans(data.entries, data.projects);
  const months = monthsOf(data.entries);
  if (!spans.length) return <p className={s.muted}>還沒有紀錄。</p>;

  // The axis runs from the first day of the first month to the end of the last.
  const start = dayNum(`${months[0]}-01`);
  const [ly, lm] = months[months.length - 1].split("-").map(Number);
  const end = Date.UTC(ly, lm, 1) / 86400000;      // first day of the month after
  const pos = (d: number) => `${((d - start) / (end - start)) * 100}%`;
  let i = 0;

  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <span className={s.muted}>淡色線是第一天到最後一天的期間，實色是真的有紀錄的日子；右側是日期範圍與實際天數。</span>
      </div>
      <div className={s.timeline}>
        <div className={s.tlRow} aria-hidden="true">
          <span />
          <span className={s.tlAxis}>
            {months.map((m) => (
              <span key={m} className={s.tlMonth} style={{ left: pos(dayNum(`${m}-01`)) }}>{Number(m.slice(5))} 月</span>
            ))}
          </span>
          <span className={s.tlMeta} />
        </div>
        {spans.map(({ project, ...x }) => (
          <div key={project.id} className={s.tlRow}>
            <span className={s.tlName} title={project.name}>
              <span className={s.dot} style={{ background: `var(--${project.color}-ink)` }} aria-hidden="true" /> {project.name}
            </span>
            <span className={s.tlTrack}>
              {months.map((m) => (
                <span key={m} className={s.tlGrid} style={{ left: pos(dayNum(`${m}-01`)) }} aria-hidden="true" />
              ))}
              <span
                className={s.tlSpan}
                style={{
                  left: pos(dayNum(x.first)),
                  width: `max(4px, ${((dayNum(x.last) + 1 - dayNum(x.first)) / (end - start)) * 100}%)`,
                  "--ink": `var(--${project.color}-ink)`,
                  "--i": i++,
                } as React.CSSProperties}
              >
                {runs(x.dates).map(([a, b]) => {
                  const len = dayNum(x.last) + 1 - dayNum(x.first);
                  return (
                    <span
                      key={a}
                      className={s.tlRun}
                      style={{
                        left: `${((dayNum(a) - dayNum(x.first)) / len) * 100}%`,
                        width: `${((dayNum(b) + 1 - dayNum(a)) / len) * 100}%`,
                      }}
                    />
                  );
                })}
              </span>
            </span>
            <span className={s.tlMeta}>
              {x.first === x.last ? shortDate(x.first) : `${shortDate(x.first)}–${shortDate(x.last)}`} · {x.days} 天
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
