// Profile defaults, shared by the profile page (browser) and the export
// endpoints (server).
import type { Profile } from "@/lib/types";

export const PROFILE_COLUMNS =
  "basic,current_job,educations,past_jobs,certificates,languages,job_preferences,side_projects,autobiography_settings";

const emptyJob = () => ({ company: "", title: "", industry: "", category: "", location: "", intro: "" });

export const emptyProfile = (): Profile => ({
  basic: {
    name: "", englishName: "", email: "", phone: "", homePhone: "", address: "", contactTime: "", jobStatus: "",
    gender: "", age: "", military: "", driverLicense: "", transport: "",
  },
  current_job: { ...emptyJob(), start: "" },
  educations: [],
  past_jobs: [],
  certificates: [],
  languages: [],
  job_preferences: {
    type: "", shift: "", startDate: "", salary: "", locations: "", remote: "", titles: "", categories: "", description: "",
    teamType: "", companyType: "", exclusions: "",
  },
  side_projects: [],
  autobiography_settings: { tone: "穩重", length: 800, focus: "" },
});

/** A stored profile row with defaults filled in for a first visit and for fields added later. */
export function normalizeProfile(row: Partial<Profile> | null): Profile {
  const base = emptyProfile();
  // Rows saved before the 104 fields existed: one level for all four skills, no issuer, no job extras.
  type Old<T> = Partial<T> & Record<string, unknown>;
  const languages = ((row?.languages ?? []) as Old<Profile["languages"][number]>[]).map((l) => {
    const level = String(l.level ?? "");
    return { listening: level, speaking: level, reading: level, writing: level, ...l };
  });
  return {
    ...base, ...row,
    basic: { ...base.basic, ...row?.basic },
    current_job: { ...base.current_job, ...row?.current_job },
    past_jobs: ((row?.past_jobs ?? []) as Old<Profile["past_jobs"][number]>[]).map((j) => ({ ...emptyJob(), tags: "", ...j })),
    certificates: ((row?.certificates ?? []) as Old<Profile["certificates"][number]>[]).map((c) => ({ issuer: "", ...c })),
    languages,
    job_preferences: { ...base.job_preferences, ...row?.job_preferences },
    side_projects: row?.side_projects ?? [],
    autobiography_settings: { ...base.autobiography_settings, ...row?.autobiography_settings },
  } as Profile;
}
