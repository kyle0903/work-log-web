// Row shapes of the Supabase tables (SPEC §3), as the pages use them.

export type PaletteKey = "sage" | "apricot" | "lavender" | "mist" | "rose";

export interface Project {
  id: string;
  name: string;
  color: PaletteKey;
  sort_order: number;
  archived: boolean;
}

export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD
  position: number;
  project_id: string;
  detail: string;   // one line; 「結論：…」 marks a conclusion (lib/entry-text)
}

export interface Task {
  id: string;
  date: string;
  project_id: string;
  content: string;
  done: boolean;
  entry_id: string | null;
}

export interface Skill {
  id: string;
  name: string;      // as written on 104
  aliases: string[];
}

// ── Profile (SPEC §5.4) ─────────────────────────────────────
// Months are "YYYY-MM"; an empty end month means "to date".
export type Tone = "穩重" | "活潑";

// Fields follow the 104 résumé, so the print page can mirror it.
export interface Profile {
  basic: {
    name: string; englishName: string; email: string; phone: string; homePhone: string;
    address: string; contactTime: string; jobStatus: string;
    gender: string; age: string; military: string; driverLicense: string; transport: string;
  };
  current_job: Job & { start: string };
  educations: { school: string; department: string; degree: string; start: string; end: string }[];
  past_jobs: (Job & { start: string; end: string; description: string; tags: string })[];
  certificates: { name: string; issuer: string }[];
  languages: { language: string; listening: string; speaking: string; reading: string; writing: string }[];
  job_preferences: {
    type: string; shift: string; startDate: string; salary: string; locations: string;
    remote: string; titles: string; categories: string; description: string;
    // Not on 104; for matching job ads (export /preferences)
    teamType: string; companyType: string; exclusions: string;
  };
  side_projects: { name: string; start: string; end: string; url: string; description: string }[];
  autobiography_settings: { tone: Tone; length: number; focus: string };
}

/** What 104 shows for a job besides the dates. */
export interface Job {
  company: string;
  title: string;
  industry: string;  // 「電腦軟體服務業 100~500人」
  category: string;  // 104 job category, e.g. 全端工程師
  location: string;
  intro: string;     // one paragraph about the company
}

export interface TargetRole {
  id: string;
  name: string;
  focus: string;     // what to stress
  tone: Tone;
  length: number;    // autobiography length in characters
}

// ── Résumé (SPEC §3 resume_versions.content) ────────────────
export type ResumeLanguage = "zh-TW" | "en";

export interface SkillGroup {
  category: string;  // e.g. 後端開發; empty in versions made before skills were grouped
  items: string[];   // 「Python（Django、FastAPI）：RESTful API 設計」
}

/** One work point of the current job, by theme: 「匯出效能優化：…」. */
export interface WorkPoint {
  title: string;
  text: string;
  source_entry_ids: string[];
}

export interface ResumeContent {
  summary: string;       // one sentence under the header
  highlights: string[];  // 實務亮點, across all jobs
  work: WorkPoint[];
  tags: string[];        // #Python … under the current job
  skills: SkillGroup[];
  autobiography: string; // 【段落標題】 sections
  language: ResumeLanguage;
}

export interface ResumeVersion {
  id: string;
  target_role_id: string | null;
  created_at: string;
  source_topic_ids: string[]; // the conclusion entries it was made from (the column predates conclusions)
  content: ResumeContent;
  note: string;
}

export interface ClientAlias {
  id: string;
  name: string;      // real client name, never sent to the AI
  alias: string;     // e.g. 金融業客戶
  enabled: boolean;
}
