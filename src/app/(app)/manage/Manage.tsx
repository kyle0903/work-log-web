"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { loadManage, type ManageData } from "@/lib/data";
import { ProjectsPanel } from "./ProjectsPanel";
import { SkillsPanel } from "./SkillsPanel";
import { ClientsPanel } from "./ClientsPanel";
import { DataPanel } from "./DataPanel";
import { LinkedAccounts } from "./LinkedAccounts";
import s from "./manage.module.css";

const TABS = [
  { id: "projects", label: "專案" },
  { id: "skills", label: "技能字典" },
  { id: "clients", label: "客戶泛稱" },
  { id: "data", label: "資料匯入匯出" },
  { id: "accounts", label: "登入帳號" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** What every panel gets: the data, an error sink, and run() for changes. */
export interface PanelProps {
  data: ManageData;
  fail: (e: unknown) => void;
  /** Runs a change, reloads the data, reports errors. Resolves false when it failed. */
  run: (fn: () => Promise<void>) => Promise<boolean>;
}

export function Manage() {
  const params = useSearchParams();
  const [tab, setTab] = useState<TabId>(params.get("link") ? "accounts" : "projects");
  const [data, setData] = useState<ManageData | null>(null);
  const [error, setError] = useState("");

  const fail = useCallback((e: unknown) => setError(e instanceof Error ? e.message : String(e)), []);
  const reload = useCallback(async () => {
    try { setData(await loadManage()); } catch (e) { fail(e); }
  }, [fail]);

  useEffect(() => {
    let alive = true;
    loadManage().then((d) => alive && setData(d)).catch((e) => alive && fail(e));
    return () => { alive = false; };
  }, [fail]);

  const run = useCallback(async (fn: () => Promise<void>) => {
    try { await fn(); await reload(); return true; } catch (e) { fail(e); return false; }
  }, [reload, fail]);

  const props = data && { data, fail, run };

  return (
    <div className={s.page}>
      <h1 className={`${s.title} rise`}>管理</h1>

      <div className={`${s.tabs} rise`} role="tablist" style={{ "--d": ".05s" } as React.CSSProperties}>
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? s.tabOn : s.tab} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p className={s.error} role="alert">
          {error} <button className={s.link} onClick={() => setError("")}>關閉</button>
        </p>
      )}

      <div key={tab} className="rise" style={{ "--d": ".1s" } as React.CSSProperties}>
        {tab === "accounts" ? <LinkedAccounts />
          : !props ? <p className={s.muted}>載入中…</p>
          : tab === "projects" ? <ProjectsPanel {...props} />
          : tab === "skills" ? <SkillsPanel {...props} />
          : tab === "clients" ? <ClientsPanel {...props} />
          : <DataPanel {...props} />}
      </div>
    </div>
  );
}
