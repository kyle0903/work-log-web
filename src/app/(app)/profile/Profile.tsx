"use client";

import { useEffect, useState } from "react";
import { loadProfile, saveProfile } from "@/lib/data";
import type { Profile as ProfileData, TargetRole, Tone } from "@/lib/types";
import s from "./profile.module.css";

const JOB_STATUS = ["在職中", "待業中", "在學中"];
const DEGREES = ["博士", "碩士", "大學", "專科", "高中", "高職"];
const LEVELS = ["略懂", "中等", "精通"];
const TONES: Tone[] = ["穩重", "活潑"];

interface Saved { profile: ProfileData; roles: TargetRole[] }

export function Profile() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [roles, setRoles] = useState<TargetRole[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    loadProfile()
      .then(({ profile, roles, email }) => {
        if (!alive) return;
        // First visit: start from the sign-in email.
        const p = profile.basic.email ? profile : { ...profile, basic: { ...profile.basic, email } };
        setSaved({ profile, roles });
        setProfile(p);
        setRoles(roles);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);

  const dirty = !!saved && JSON.stringify({ profile, roles }) !== JSON.stringify(saved);

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  if (!profile) {
    return error ? <p className={s.error} role="alert">{error}</p> : <p className={s.muted}>載入中…</p>;
  }

  const set = <K extends keyof ProfileData>(key: K, value: ProfileData[K]) => setProfile({ ...profile, [key]: value });

  const save = async () => {
    if (roles.some((r) => !r.name.trim())) return setError("每個目標職位都要填名稱。");
    setSaving(true);
    setError("");
    try {
      // Rows left completely empty are dropped.
      const filled = <T extends object>(list: T[]) => list.filter((x) => Object.values(x).some((v) => String(v).trim()));
      const clean: ProfileData = {
        ...profile,
        educations: filled(profile.educations),
        past_jobs: filled(profile.past_jobs),
        certificates: filled(profile.certificates),
        languages: filled(profile.languages),
        side_projects: filled(profile.side_projects),
      };
      await saveProfile(clean, roles, saved!.roles);
      setProfile(clean);
      setSaved({ profile: clean, roles });
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);
    } catch (e) {
      setError(`儲存失敗：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  const { basic, current_job: job, job_preferences: pref, autobiography_settings: auto } = profile;
  const setBasic = (patch: Partial<ProfileData["basic"]>) => set("basic", { ...basic, ...patch });
  const setJob = (patch: Partial<ProfileData["current_job"]>) => set("current_job", { ...job, ...patch });
  const setPref = (patch: Partial<ProfileData["job_preferences"]>) => set("job_preferences", { ...pref, ...patch });

  return (
    <div className={s.page}>
      <div className="rise">
        <h1 className={s.title}>個人資料</h1>
        <p className={s.muted}>產生履歷和自傳時會用到這裡的資料。</p>
      </div>

      <Card title="基本資料" d=".05s">
        <div className={s.grid3}>
          <Text label="姓名" value={basic.name} onChange={(v) => setBasic({ name: v })} />
          <Text label="英文姓名" value={basic.englishName} onChange={(v) => setBasic({ englishName: v })} />
          <Field label="就業狀態"><Select value={basic.jobStatus} options={JOB_STATUS} onChange={(v) => setBasic({ jobStatus: v })} /></Field>
          <Field label="性別"><Select value={basic.gender} options={["男", "女"]} onChange={(v) => setBasic({ gender: v })} /></Field>
          <Text label="年齡" value={basic.age} placeholder="例如 29歲" onChange={(v) => setBasic({ age: v })} />
          <Text label="兵役" value={basic.military} placeholder="例如 役畢(2023/4)" onChange={(v) => setBasic({ military: v })} />
          <Text label="主要手機" type="tel" value={basic.phone} onChange={(v) => setBasic({ phone: v })} />
          <Text label="聯絡電話" type="tel" value={basic.homePhone} onChange={(v) => setBasic({ homePhone: v })} />
          <Text label="E-mail" type="email" value={basic.email} onChange={(v) => setBasic({ email: v })} />
          <Text label="通訊地址" value={basic.address} onChange={(v) => setBasic({ address: v })} />
          <Text label="聯絡方式" value={basic.contactTime} placeholder="例如 手機連絡，8:00 - 22:00" onChange={(v) => setBasic({ contactTime: v })} />
          <Text label="駕駛執照" value={basic.driverLicense} onChange={(v) => setBasic({ driverLicense: v })} />
          <Text label="交通工具" value={basic.transport} onChange={(v) => setBasic({ transport: v })} />
        </div>
      </Card>

      <Card title="求職條件" d=".07s">
        <div className={s.grid3}>
          <Text label="希望性質" value={pref.type} placeholder="例如 全職工作" onChange={(v) => setPref({ type: v })} />
          <Text label="上班時段" value={pref.shift} placeholder="例如 日班" onChange={(v) => setPref({ shift: v })} />
          <Text label="可上班日" value={pref.startDate} placeholder="例如 錄取後一個月可上班" onChange={(v) => setPref({ startDate: v })} />
          <Text label="希望待遇" value={pref.salary} placeholder="例如 面議" onChange={(v) => setPref({ salary: v })} />
          <Text label="希望地點" value={pref.locations} onChange={(v) => setPref({ locations: v })} />
          <Text label="遠端工作" value={pref.remote} placeholder="例如 對遠端工作有意願" onChange={(v) => setPref({ remote: v })} />
          <Text label="希望職稱" value={pref.titles} onChange={(v) => setPref({ titles: v })} />
          <Text label="希望職類" value={pref.categories} onChange={(v) => setPref({ categories: v })} />
        </div>
        <Field label="希望的工作內容">
          <textarea className={`input ${s.area}`} rows={2} value={pref.description} onChange={(e) => setPref({ description: e.target.value })} />
        </Field>
        <p className={s.muted}>以下不會出現在 104 履歷上，給 AI 比對職缺用。</p>
        <div className={s.grid}>
          <Text label="團隊類型" value={pref.teamType} placeholder="例如 產品團隊、5～15 人" onChange={(v) => setPref({ teamType: v })} />
          <Text label="公司類型" value={pref.companyType} placeholder="例如 產品公司、新創、外商" onChange={(v) => setPref({ companyType: v })} />
        </div>
        <Field label="不考慮的條件">
          <textarea className={`input ${s.area}`} rows={2} value={pref.exclusions} placeholder="例如 外包派駐、需要輪班、博弈產業" onChange={(e) => setPref({ exclusions: e.target.value })} />
        </Field>
      </Card>

      <Card title="目前的工作" hint="工作紀錄會寫成這份工作的工作內容。" d=".1s">
        <div className={s.grid3}>
          <Text label="公司" value={job.company} onChange={(v) => setJob({ company: v })} />
          <Text label="職稱" value={job.title} onChange={(v) => setJob({ title: v })} />
          <Text label="到職" type="month" value={job.start} onChange={(v) => setJob({ start: v })} />
          <Text label="產業與規模" value={job.industry} placeholder="例如 電腦軟體服務業 100~500人" onChange={(v) => setJob({ industry: v })} />
          <Text label="職務類別" value={job.category} placeholder="例如 全端工程師" onChange={(v) => setJob({ category: v })} />
          <Text label="地點" value={job.location} onChange={(v) => setJob({ location: v })} />
        </div>
        <Field label="公司簡介">
          <textarea className={`input ${s.area}`} rows={3} value={job.intro} onChange={(e) => setJob({ intro: e.target.value })} />
        </Field>
      </Card>

      <Card title="過去的工作經歷" hint="工作紀錄沒有涵蓋的工作，在這裡手動填。" d=".15s">
        <Rows
          items={profile.past_jobs}
          onChange={(v) => set("past_jobs", v)}
          blank={{ company: "", title: "", start: "", end: "", industry: "", category: "", location: "", intro: "", description: "", tags: "" }}
          addLabel="新增一份工作"
          render={(x, put) => (
            <>
              <div className={s.grid4}>
                <Text label="公司" value={x.company} onChange={(v) => put({ company: v })} />
                <Text label="職稱" value={x.title} onChange={(v) => put({ title: v })} />
                <Text label="開始" type="month" value={x.start} onChange={(v) => put({ start: v })} />
                <Text label="結束" type="month" value={x.end} onChange={(v) => put({ end: v })} />
              </div>
              <div className={s.grid3}>
                <Text label="產業與規模" value={x.industry} onChange={(v) => put({ industry: v })} />
                <Text label="職務類別" value={x.category} onChange={(v) => put({ category: v })} />
                <Text label="地點" value={x.location} onChange={(v) => put({ location: v })} />
              </div>
              <Field label="公司簡介">
                <textarea className={`input ${s.area}`} rows={2} value={x.intro} onChange={(e) => put({ intro: e.target.value })} />
              </Field>
              <Field label="工作內容">
                <textarea className={`input ${s.area}`} rows={4} value={x.description} placeholder="一行一點" onChange={(e) => put({ description: e.target.value })} />
              </Field>
              <Text label="技術標籤" value={x.tags} placeholder="例如 #Python #FastAPI" onChange={(v) => put({ tags: v })} />
            </>
          )}
        />
      </Card>

      <Card title="學歷" d=".2s">
        <Rows
          items={profile.educations}
          onChange={(v) => set("educations", v)}
          blank={{ school: "", department: "", degree: "", start: "", end: "" }}
          addLabel="新增學歷"
          render={(x, put) => (
            <div className={s.grid5}>
              <Field label="學校"><input className="input" value={x.school} onChange={(e) => put({ school: e.target.value })} /></Field>
              <Field label="科系"><input className="input" value={x.department} onChange={(e) => put({ department: e.target.value })} /></Field>
              <Field label="學歷"><Select value={x.degree} options={DEGREES} onChange={(v) => put({ degree: v })} /></Field>
              <Field label="入學"><input className="input" type="month" value={x.start} onChange={(e) => put({ start: e.target.value })} /></Field>
              <Field label="畢業"><input className="input" type="month" value={x.end} onChange={(e) => put({ end: e.target.value })} /></Field>
            </div>
          )}
        />
      </Card>

      <div className={s.pair}>
        <Card title="證照" d=".25s">
          <Rows
            items={profile.certificates}
            onChange={(v) => set("certificates", v)}
            blank={{ name: "", issuer: "" }}
            addLabel="新增證照"
            render={(x, put) => (
              <div className={s.grid}>
                <Text label="證照名稱" value={x.name} placeholder="例如 TOEIC (多益測驗) 595" onChange={(v) => put({ name: v })} />
                <Text label="發證單位" value={x.issuer} onChange={(v) => put({ issuer: v })} />
              </div>
            )}
          />
        </Card>
        <Card title="語文能力" d=".25s">
          <Rows
            items={profile.languages}
            onChange={(v) => set("languages", v)}
            blank={{ language: "", listening: "", speaking: "", reading: "", writing: "" }}
            addLabel="新增語言"
            render={(x, put) => (
              <div className={s.grid5}>
                <Text label="語言" value={x.language} placeholder="例如 英文" onChange={(v) => put({ language: v })} />
                <Field label="聽"><Select value={x.listening} options={LEVELS} onChange={(v) => put({ listening: v })} /></Field>
                <Field label="說"><Select value={x.speaking} options={LEVELS} onChange={(v) => put({ speaking: v })} /></Field>
                <Field label="讀"><Select value={x.reading} options={LEVELS} onChange={(v) => put({ reading: v })} /></Field>
                <Field label="寫"><Select value={x.writing} options={LEVELS} onChange={(v) => put({ writing: v })} /></Field>
              </div>
            )}
          />
        </Card>
      </div>

      <Card title="專案成就" hint="Side Project 或工作以外的作品。" d=".28s">
        <Rows
          items={profile.side_projects}
          onChange={(v) => set("side_projects", v)}
          blank={{ name: "", start: "", end: "", url: "", description: "" }}
          addLabel="新增專案"
          render={(x, put) => (
            <>
              <div className={s.grid4}>
                <Text label="專案名稱" value={x.name} onChange={(v) => put({ name: v })} />
                <Text label="連結" value={x.url} onChange={(v) => put({ url: v })} />
                <Text label="開始" type="month" value={x.start} onChange={(v) => put({ start: v })} />
                <Text label="結束" type="month" value={x.end} onChange={(v) => put({ end: v })} />
              </div>
              <Field label="說明">
                <textarea className={`input ${s.area}`} rows={3} value={x.description} placeholder="一行一點" onChange={(e) => put({ description: e.target.value })} />
              </Field>
            </>
          )}
        />
      </Card>

      <Card title="目標職位" hint="可以有多組，產生履歷時選一組，內容的取捨和排序會依職位調整。" d=".3s">
        <Rows
          items={roles}
          onChange={setRoles}
          blank={() => ({ id: crypto.randomUUID(), name: "", focus: "", tone: "穩重" as Tone, length: 800 })}
          addLabel="新增目標職位"
          render={(x, put) => (
            <>
              <div className={s.grid3}>
                <Field label="職位名稱"><input className="input" value={x.name} placeholder="例如 後端工程師" onChange={(e) => put({ name: e.target.value })} /></Field>
                <Field label="語氣"><Select value={x.tone} options={TONES} onChange={(v) => put({ tone: v as Tone })} /></Field>
                <Field label="自傳字數"><Length value={x.length} onChange={(n) => put({ length: n })} /></Field>
              </div>
              <Field label="想強調的重點">
                <textarea className={`input ${s.area}`} rows={2} value={x.focus} placeholder="例如 後端效能優化、系統穩定性" onChange={(e) => put({ focus: e.target.value })} />
              </Field>
            </>
          )}
        />
      </Card>

      <Card title="自傳設定" hint="沒有選目標職位時用這組設定。" d=".35s">
        <div className={s.grid}>
          <Field label="語氣"><Select value={auto.tone} options={TONES} onChange={(v) => set("autobiography_settings", { ...auto, tone: v as Tone })} /></Field>
          <Field label="字數"><Length value={auto.length} onChange={(n) => set("autobiography_settings", { ...auto, length: n })} /></Field>
        </div>
        <Field label="想強調的重點">
          <textarea className={`input ${s.area}`} rows={2} value={auto.focus} onChange={(e) => set("autobiography_settings", { ...auto, focus: e.target.value })} />
        </Field>
      </Card>

      <div className={s.saveBar}>
        {error && <span className={s.error} role="alert">{error}</span>}
        <span className={`${s.saved} ${justSaved ? s.savedOn : ""}`} aria-live="polite">{justSaved ? "已儲存" : ""}</span>
        {dirty && !justSaved && <span className={s.muted}>尚未儲存</span>}
        <button className="btn btn-primary" onClick={save} disabled={saving || !dirty}>{saving ? "儲存中…" : "儲存"}</button>
      </div>
    </div>
  );
}

// ── Pieces ──────────────────────────────────────────────────
function Card({ title, hint, d, children }: { title: string; hint?: string; d: string; children: React.ReactNode }) {
  return (
    <section className={`${s.card} rise`} style={{ "--d": d } as React.CSSProperties}>
      <div className={s.cardHead}>
        <h2 className={s.cardTitle}>{title}</h2>
        {hint && <p className={s.muted}>{hint}</p>}
      </div>
      <div className={s.cardBody}>{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className={s.field}><span className={s.label}>{label}</span>{children}</label>;
}

function Text({ label, value, onChange, type = "text", placeholder }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
}) {
  return (
    <Field label={label}>
      <input className="input" type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function Select({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">請選擇</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function Length({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <input className="input" type="number" min={100} max={3000} step={100} value={value}
      onChange={(e) => onChange(Number(e.target.value) || 0)} />
  );
}

/** A list of same-shaped items with add and remove. */
function Rows<T>({ items, onChange, blank, addLabel, render }: {
  items: T[];
  onChange: (items: T[]) => void;
  blank: T | (() => T);
  addLabel: string;
  render: (item: T, put: (patch: Partial<T>) => void) => React.ReactNode;
}) {
  const add = () => onChange([...items, typeof blank === "function" ? (blank as () => T)() : blank]);
  return (
    <div className={s.rows}>
      {items.map((x, i) => (
        <div key={i} className={s.row}>
          <div className={s.rowBody}>
            {render(x, (patch) => onChange(items.map((y, j) => (j === i ? { ...y, ...patch } : y))))}
          </div>
          <button type="button" className={s.remove} aria-label="刪除" onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      ))}
      <button type="button" className={`btn btn-soft ${s.add}`} onClick={add}>＋ {addLabel}</button>
    </div>
  );
}
