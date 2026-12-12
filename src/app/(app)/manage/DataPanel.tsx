"use client";

import { useState } from "react";
import { importDays, UNTAGGED } from "@/lib/data";
import { parseDataMd, toDataMd, type MdDay } from "@/lib/md";
import { todayStr } from "@/lib/dates";
import type { PanelProps } from "./Manage";
import s from "./manage.module.css";

interface Preview { file: string; days: MdDay[]; warnings: string[]; overwrite: number; newProjects: string[]; entries: number; tasks: number }

export function DataPanel({ data, fail, run }: PanelProps) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [done, setDone] = useState("");

  const exportMd = () => {
    const blob = new Blob([toDataMd(data)], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `work-log-${todayStr()}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const pick = async (file: File | undefined) => {
    setDone("");
    if (!file) return;
    const { days, warnings } = parseDataMd(await file.text());
    if (!days.length) return fail("檔案裡找不到任何「## 2026-12-08」這種日期標題，請確認是資料 MD 格式。");
    const existing = new Set([...data.entries.map((e) => e.date), ...data.tasks.map((t) => t.date)]);
    const names = new Set(data.projects.map((p) => p.name));
    setPreview({
      file: file.name, days, warnings,
      overwrite: days.filter((d) => existing.has(d.date)).length,
      newProjects: [...new Set(days.flatMap((d) => [...d.entries, ...d.tasks].map((x) => x.project ?? UNTAGGED)))].filter((n) => !names.has(n)),
      entries: days.reduce((n, d) => n + d.entries.length, 0),
      tasks: days.reduce((n, d) => n + d.tasks.length, 0),
    });
  };

  const apply = async () => {
    const p = preview!;
    setPreview(null);
    if (await run(() => importDays(p.days, data))) {
      setDone(`已匯入 ${p.days.length} 天：${p.entries} 筆紀錄、${p.tasks} 筆待辦。`);
    }
  };

  return (
    <div className={s.stack}>
      <section className={s.card}>
        <div className={s.cardHead}>
          <h2 className={s.cardTitle}>匯出資料 MD</h2>
          <p className={s.muted}>所有紀錄與待辦，逐日列出，可以原樣匯回，用來備份。</p>
        </div>
        <button className="btn btn-primary" onClick={exportMd}>下載 work-log.md</button>
      </section>

      <section className={s.card}>
        <div className={s.cardHead}>
          <h2 className={s.cardTitle}>匯入資料 MD</h2>
          <p className={s.muted}>檔案裡出現的每一天都會整天覆蓋；沒出現的日子不受影響。舊版結尾的「(2h)」會自動忽略。</p>
        </div>
        <label className={`btn btn-soft ${s.fileBtn}`}>
          選擇 .md 檔案
          <input type="file" accept=".md,text/markdown,text/plain" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>

        {preview && (
          <div className={s.preview}>
            <p><b>{preview.file}</b>：{preview.days.length} 天（{preview.days[0].date} 到 {preview.days.at(-1)!.date}），{preview.entries} 筆紀錄、{preview.tasks} 筆待辦。</p>
            <p>其中 <b>{preview.overwrite}</b> 天已經有資料，會被覆蓋；{preview.days.length - preview.overwrite} 天是新的。</p>
            {preview.newProjects.length > 0 && <p>會新增專案：{preview.newProjects.join("、")}</p>}
            {preview.warnings.length > 0 && (
              <details>
                <summary>{preview.warnings.length} 行看不懂，會略過</summary>
                <ul>{preview.warnings.slice(0, 50).map((w) => <li key={w}>{w}</li>)}</ul>
              </details>
            )}
            <div className={s.actions}>
              <button className="btn btn-ghost" onClick={() => setPreview(null)}>取消</button>
              <button className="btn btn-primary" onClick={apply}>
                {preview.overwrite ? `覆蓋 ${preview.overwrite} 天並匯入` : "匯入"}
              </button>
            </div>
          </div>
        )}
        {done && <p className={s.ok} role="status">{done}</p>}
      </section>
    </div>
  );
}
