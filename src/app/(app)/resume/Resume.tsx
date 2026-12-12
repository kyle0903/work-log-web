"use client";

import { useEffect, useMemo, useState } from "react";
import { deleteResumeVersion, generateResume, insertResumeVersion, loadResume, type ResumeData } from "@/lib/data";
import { shortDate, todayStr } from "@/lib/dates";
import { conclusionText, isConclusion } from "@/lib/entry-text";
import { cleanSkills, introText, parseSkills, resumeMd, skillsText, workText } from "@/lib/resume";
import { matchScore } from "@/lib/search";
import { ResumePaper, type PaperField } from "@/components/ResumePaper";
import type { ResumeContent, ResumeLanguage, ResumeVersion, WorkPoint } from "@/lib/types";
import s from "./resume.module.css";

export function Resume() {
  const [data, setData] = useState<ResumeData | null>(null);
  const [error, setError] = useState("");
  const [roleId, setRoleId] = useState("");
  const [language, setLanguage] = useState<ResumeLanguage>("zh-TW");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [versionId, setVersionId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadResume()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setRoleId(d.roles[0]?.id ?? "");
        setSelected(new Set(d.entries.filter((e) => isConclusion(e.detail)).map((e) => e.id)));
        setVersionId(d.versions[0]?.id ?? "");
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);

  if (!data) return error ? <p className={s.error} role="alert">{error}</p> : <p className={s.muted}>載入中…</p>;

  const version = data.versions.find((v) => v.id === versionId);

  const addVersion = (v: ResumeVersion) => {
    setData({ ...data, versions: [v, ...data.versions] });
    setVersionId(v.id);
  };

  /** After a delete, show the newest version left. */
  const removeVersion = (id: string) => {
    const rest = data.versions.filter((v) => v.id !== id);
    setData({ ...data, versions: rest });
    setVersionId(rest[0]?.id ?? "");
  };

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      addVersion(await generateResume({ roleId: roleId || null, entryIds: [...selected], language }));
    } catch (e) {
      setError(`產生失敗：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={s.page}>
      <div className={`${s.side} rise`}>
        <header className={s.head}>
          <h1 className={s.title}>履歷</h1>
          <p className={s.muted}>選目標職位和要寫進履歷的結論，右邊會產生 104 格式的履歷。</p>
        </header>

        <section className={s.settings}>
          <label className={s.field}>
            <span className={s.label}>目標職位</span>
            <select className="input" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              {data.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              <option value="">不指定（用自傳設定）</option>
            </select>
          </label>
          <div className={s.field}>
            <span className={s.label}>語言</span>
            <div className={s.seg} role="group" aria-label="語言">
              {(["zh-TW", "en"] as const).map((l) => (
                <button key={l} className={language === l ? s.segOn : s.segBtn} aria-pressed={language === l} onClick={() => setLanguage(l)}>
                  {l === "zh-TW" ? "繁體中文" : "English"}
                </button>
              ))}
            </div>
          </div>
        </section>

        <ConclusionPicker data={data} selected={selected} onChange={setSelected} />

        <div className={s.generate}>
          {error && <p className={s.error} role="alert">{error}</p>}
          {busy && <span className={s.muted}>大約需要一分鐘</span>}
          <button className="btn btn-primary btn-lg" onClick={generate} disabled={busy || !selected.size}>
            {busy ? "產生中…" : "產生履歷"}
          </button>
        </div>
      </div>

      <div className={`${s.preview} rise`} style={{ "--d": ".1s" } as React.CSSProperties}>
        {version
          ? <VersionView key={version.id} version={version} data={data} onPick={setVersionId} onSaved={addVersion} onDeleted={removeVersion} />
          : <div className={s.empty}><p className={s.muted}>還沒有產生過履歷。左邊選好職位和結論，按「產生履歷」。</p></div>}
      </div>
    </div>
  );
}

// ── Conclusions, grouped by project ─────────────────────────
function ConclusionPicker({ data, selected, onChange }: { data: ResumeData; selected: Set<string>; onChange: (s: Set<string>) => void }) {
  const [query, setQuery] = useState("");

  // Newest first inside each project.
  const groups = useMemo(() => data.projects.flatMap((project) => {
    const list = data.entries
      .filter((e) => e.project_id === project.id && isConclusion(e.detail))
      .sort((a, b) => b.date.localeCompare(a.date) || a.position - b.position);
    return list.length ? [{ project, list }] : [];
  }), [data]);

  const shown = groups
    .map((g) => ({ ...g, list: g.list.filter((e) => matchScore(query, e.detail) || matchScore(query, g.project.name)) }))
    .filter((g) => g.list.length);
  const all = groups.flatMap((g) => g.list.map((e) => e.id));
  const picked = all.filter((id) => selected.has(id)).length;

  const set = (ids: string[], on: boolean) => {
    const next = new Set(selected);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    onChange(next);
  };

  if (!all.length) {
    return (
      <section className={s.picker}>
        <h2 className={s.h2}>選結論</h2>
        <p className={s.muted}>還沒有結論。在今天頁寫紀錄時，一件事告一段落就按「結論」，寫下做了什麼和成果。</p>
      </section>
    );
  }

  return (
    <section className={s.picker}>
      <div className={s.pickHead}>
        <h2 className={s.h2}>選結論</h2>
        <span className={s.muted}>{picked} / {all.length} 筆</span>
        <span className={s.pickBtns}>
          <button className="btn btn-ghost" onClick={() => onChange(new Set(all))}>全選</button>
          <button className="btn btn-ghost" onClick={() => onChange(new Set())}>全不選</button>
        </span>
      </div>
      <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜尋結論或專案" aria-label="搜尋結論或專案" />

      <div className={s.groups}>
        {shown.map(({ project, list }) => {
          const ids = list.map((e) => e.id);
          const on = ids.filter((id) => selected.has(id)).length;
          return (
            <div key={project.id} className={s.group}>
              <label className={s.groupHead}>
                <input type="checkbox" className={s.check} checked={on === ids.length}
                  ref={(el) => { if (el) el.indeterminate = on > 0 && on < ids.length; }}
                  onChange={(e) => set(ids, e.target.checked)} />
                <span className={s.dot} style={{ background: `var(--${project.color}-ink)` }} aria-hidden="true" />
                <span className={s.groupName}>{project.name}</span>
                <span className={s.muted}>{on} / {ids.length}</span>
              </label>
              <ul className={s.items}>
                {list.map((e) => (
                  <li key={e.id}>
                    <label className={selected.has(e.id) ? s.itemOn : s.item}>
                      <input type="checkbox" className={s.check} checked={selected.has(e.id)} onChange={(ev) => set([e.id], ev.target.checked)} />
                      <span className={s.date}>{shortDate(e.date)}</span>
                      <span>{conclusionText(e.detail)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {!shown.length && <p className={s.muted}>找不到符合的結論。</p>}
      </div>
    </section>
  );
}

// ── One version: preview, edit, compare, export ─────────────
function VersionView({ version, data, onPick, onSaved, onDeleted }: {
  version: ResumeVersion;
  data: ResumeData;
  onPick: (id: string) => void;
  onSaved: (v: ResumeVersion) => void;
  onDeleted: (id: string) => void;
}) {
  const [draft, setDraft] = useState<ResumeContent | null>(null);
  const [compareId, setCompareId] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const c = draft ?? version.content;
  const entryById = useMemo(() => new Map(data.entries.map((e) => [e.id, e])), [data.entries]);
  const other = data.versions.find((v) => v.id === compareId);
  const roleName = data.roles.find((r) => r.id === version.target_role_id)?.name;

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError("");
    try {
      const clean: ResumeContent = {
        ...draft,
        summary: draft.summary.trim(),
        highlights: draft.highlights.map((h) => h.trim()).filter(Boolean),
        work: draft.work.map((w) => ({ ...w, title: w.title.trim(), text: w.text.trim() })).filter((w) => w.text),
        tags: draft.tags.map((t) => t.replace(/^#/, "").trim()).filter(Boolean),
        skills: cleanSkills(draft.skills),
        autobiography: draft.autobiography.trim(),
      };
      onSaved(await insertResumeVersion({
        target_role_id: version.target_role_id, source_topic_ids: version.source_topic_ids, content: clean, note: "手動編輯",
      }));
    } catch (e) {
      setError(`儲存失敗：${e instanceof Error ? e.message : String(e)}`);
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`刪除這個版本？\n${label(version)}\n刪除後無法復原。`)) return;
    setSaving(true);
    setError("");
    try {
      await deleteResumeVersion(version.id);
      onDeleted(version.id);
    } catch (e) {
      setError(`刪除失敗：${e instanceof Error ? e.message : String(e)}`);
      setSaving(false);
    }
  };

  const exportMd = () => {
    const blob = new Blob([resumeMd(version.content, data.profile, roleName)], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `resume-${todayStr()}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const label = (v: ResumeVersion) => {
    const role = data.roles.find((r) => r.id === v.target_role_id)?.name ?? "未指定職位";
    const d = new Date(v.created_at);
    const time = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return `${time} · ${role} · ${v.content.language === "en" ? "English" : "中文"} · ${v.note || "AI 產生"}`;
  };

  /** Changes or (with null) removes work point i. */
  const setPoint = (i: number, patch: Partial<WorkPoint> | null) => setDraft({
    ...c,
    work: patch === null ? c.work.filter((_, j) => j !== i) : c.work.map((w, j) => (j === i ? { ...w, ...patch } : w)),
  });

  const copyText: Record<PaperField, string> = {
    intro: introText(c), work: workText(c, data.profile.current_job.intro), skills: skillsText(c), autobiography: c.autobiography,
  };

  const point = (w: WorkPoint, i: number) => {
    if (draft) {
      return (
        <span className={s.editRow}>
          <span className={s.editPoint}>
            <input className="input" value={w.title} placeholder="標題，例如 匯出效能優化" aria-label="標題" onChange={(e) => setPoint(i, { title: e.target.value })} />
            <textarea className={`input ${s.area}`} rows={2} value={w.text} aria-label="內容" onChange={(e) => setPoint(i, { text: e.target.value })} />
          </span>
          <button className={s.remove} aria-label="刪除這一點" onClick={() => setPoint(i, null)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </span>
      );
    }
    const key = String(i);
    const ids = w.source_entry_ids;
    return (
      <>
        <button className={s.bullet} aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)} title="看這一點來自哪幾筆紀錄">
          {w.title && <strong>{w.title}：</strong>}{w.text}<span className={s.srcCount}>{ids.length} 筆</span>
        </button>
        {open === key && (
          <ul className={s.sources}>
            {ids.map((id) => {
              const e = entryById.get(id);
              return (
                <li key={id}>
                  {e ? (
                    <><span className={s.date}>{shortDate(e.date)}</span><span>{e.detail}</span></>
                  ) : <span className={s.muted}>這筆紀錄已經刪除</span>}
                </li>
              );
            })}
          </ul>
        )}
      </>
    );
  };

  return (
    <>
      <div className={s.toolbar}>
        <select className={`input ${s.versionSelect}`} value={version.id} onChange={(e) => onPick(e.target.value)} aria-label="版本" disabled={!!draft}>
          {data.versions.map((v) => <option key={v.id} value={v.id}>{label(v)}</option>)}
        </select>
        {draft ? (
          <>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "儲存中…" : "存成新版本"}</button>
            <button className="btn btn-ghost" onClick={() => setDraft(null)} disabled={saving}>取消</button>
          </>
        ) : (
          <>
            <button className="btn btn-soft" onClick={() => { setCompareId(""); setDraft(structuredClone(version.content)); }}>編輯</button>
            <a className="btn btn-soft" href={`/resume/print?v=${version.id}`} target="_blank" rel="noopener">104 PDF</a>
            <button className="btn btn-soft" onClick={exportMd}>匯出 MD</button>
            <button className="btn btn-ghost" onClick={remove} disabled={saving}>刪除</button>
            {data.versions.length > 1 && (
              <select className={`input ${s.compareSelect}`} value={compareId} onChange={(e) => setCompareId(e.target.value)} aria-label="比較版本">
                <option value="">比較…</option>
                {data.versions.filter((v) => v.id !== version.id).map((v) => <option key={v.id} value={v.id}>{label(v)}</option>)}
              </select>
            )}
          </>
        )}
      </div>
      {error && <p className={s.error} role="alert">{error}</p>}

      {other ? (
        <div className={s.compare}>
          {[version, other].map((v) => (
            <div key={v.id} className={s.compareCol}>
              <p className={s.muted}>{label(v)}</p>
              <h3 className={s.h3}>自我推薦</h3>
              <p className={s.pre}>{introText(v.content)}</p>
              <h3 className={s.h3}>工作內容</h3>
              <p className={s.pre}>{workText(v.content)}</p>
              <h3 className={s.h3}>專長</h3>
              <p className={s.pre}>{skillsText(v.content)}</p>
              <h3 className={s.h3}>自傳</h3>
              <p className={s.pre}>{v.content.autobiography}</p>
            </div>
          ))}
        </div>
      ) : (
        <ResumePaper
          content={c}
          profile={data.profile}
          roleName={roleName}
          point={point}
          edit={draft ? {
            summary: (
              <textarea className={`input ${s.area}`} rows={2} value={c.summary} aria-label="一句話簡介"
                onChange={(e) => setDraft({ ...c, summary: e.target.value })} />
            ),
            highlights: (
              <textarea className={`input ${s.area}`} rows={Math.max(3, c.highlights.length + 1)} value={c.highlights.join("\n")}
                aria-label="實務亮點，一行一點" onChange={(e) => setDraft({ ...c, highlights: e.target.value.split("\n") })} />
            ),
            tags: (
              <input className="input" value={c.tags.join(" ")} aria-label="技術標籤，用空白分隔"
                onChange={(e) => setDraft({ ...c, tags: e.target.value.split(/\s+/) })} />
            ),
            skills: (
              <textarea className={`input ${s.area}`} rows={c.skills.reduce((n, g) => n + g.items.length + 1, 1)} value={skillsText(c)}
                aria-label="專長：分類寫成【分類】自成一行，下面一行一項"
                onChange={(e) => setDraft({ ...c, skills: parseSkills(e.target.value) })} />
            ),
            autobiography: (
              <textarea className={`input ${s.area}`} rows={20} value={c.autobiography} aria-label="自傳"
                onChange={(e) => setDraft({ ...c, autobiography: e.target.value })} />
            ),
          } : undefined}
          action={draft ? undefined : (field) => <CopyButton text={copyText[field]} />}
        />
      )}
    </>
  );
}

/** Copies one 104 field (SPEC §5.3 逐欄複製). */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return <button className={s.copy} onClick={copy} aria-live="polite">{copied ? "已複製" : "複製"}</button>;
}
