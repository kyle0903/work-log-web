// POST /api/resume — generate a résumé from the chosen conclusions and save it
// as a new version (SPEC §5.3, §6). Reads with the signed-in user's session, so
// RLS limits everything to their rows.
import { createClient } from "@/lib/supabase/server";
import { isAllowedEmail } from "@/lib/allowed";
import { generateResume, type ResumeRequest } from "@/lib/ai";
import { conclusionText, isConclusion } from "@/lib/entry-text";
import { maskClients } from "@/lib/mask-clients";
import type { ClientAlias, Entry, Profile, Project, ResumeContent, ResumeLanguage, TargetRole } from "@/lib/types";

export const maxDuration = 300;

interface Body { roleId: string | null; entryIds: string[]; language: ResumeLanguage }

export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !isAllowedEmail(user.email)) return Response.json({ error: "沒有登入" }, { status: 401 });

  const body = (await request.json()) as Body;
  if (!body.entryIds?.length) return Response.json({ error: "至少要選一筆結論" }, { status: 400 });

  try {
    const [projects, entries, profile, role, aliases, skills] = await Promise.all([
      db.from("projects").select("id,name,sort_order").order("sort_order"),
      db.from("entries").select("id,date,position,project_id,detail")
        .in("id", body.entryIds).order("date").order("position"),
      db.from("profile").select(
        "current_job,educations,past_jobs,certificates,languages,job_preferences,side_projects,autobiography_settings",
      ).maybeSingle(),
      body.roleId ? db.from("target_roles").select("id,name,focus,tone,length").eq("id", body.roleId).single() : null,
      db.from("client_aliases").select("name,alias,enabled").eq("enabled", true),
      db.from("skills").select("name"),
    ]);
    for (const r of [projects, entries, profile, role, aliases, skills]) if (r?.error) throw new Error(r.error.message);

    const list = (entries.data as Entry[]).filter((e) => isConclusion(e.detail));
    if (!list.length) return Response.json({ error: "選的紀錄裡沒有結論" }, { status: 400 });

    // Short ids keep the prompt small; map them back afterwards.
    const shortId = new Map(list.map((e, i) => [e.id, `e${i + 1}`]));
    const longId = new Map([...shortId].map(([long, short]) => [short, long]));

    const records = (projects.data as Project[])
      .map((p) => ({
        project: p.name,
        conclusions: list.filter((e) => e.project_id === p.id)
          .map((e) => ({ id: shortId.get(e.id)!, date: e.date, text: conclusionText(e.detail) })),
      }))
      .filter((r) => r.conclusions.length);

    const p = (profile.data ?? {}) as Partial<Profile>;
    const r = role?.data as TargetRole | undefined;
    const auto = { tone: "穩重", length: 800, focus: "", ...p.autobiography_settings };
    const job = p.current_job;
    const req: ResumeRequest = {
      language: body.language,
      today: new Date().toISOString().slice(0, 10),
      targetRole: r ? { name: r.name, focus: r.focus } : null,
      autobiography: { tone: r?.tone ?? auto.tone, length: r?.length ?? auto.length, focus: auto.focus },
      profile: {
        currentJob: {
          company: job?.company ?? "", title: job?.title ?? "", start: job?.start ?? "",
          industry: job?.industry ?? "", intro: job?.intro ?? "",
        },
        pastJobs: (p.past_jobs ?? []).map((j) => ({
          company: j.company, title: j.title, start: j.start, end: j.end, intro: j.intro ?? "", description: j.description,
        })),
        educations: p.educations ?? [],
        certificates: (p.certificates ?? []).map((c) => c.name),
        languages: p.languages ?? [],
        sideProjects: (p.side_projects ?? []).map((x) => ({ name: x.name, start: x.start, end: x.end, description: x.description })),
        wanted: { titles: p.job_preferences?.titles ?? "", description: p.job_preferences?.description ?? "" },
      },
      skillDictionary: (skills.data as { name: string }[]).map((s) => s.name),
      records,
    };

    const reply = await generateResume(maskClients(req, aliases.data as ClientAlias[]));

    // Keep only ids we sent; a work point with no valid source is dropped.
    const content: ResumeContent = {
      summary: reply.summary,
      highlights: reply.highlights,
      work: reply.work
        .map((w) => ({ title: w.title, text: w.text, source_entry_ids: w.source_entry_ids.flatMap((id) => longId.get(id) ?? []) }))
        .filter((w) => w.text.trim() && w.source_entry_ids.length),
      tags: reply.tags,
      skills: reply.skills,
      autobiography: reply.autobiography,
      language: body.language,
    };

    const saved = await db.from("resume_versions")
      .insert({ target_role_id: body.roleId, source_topic_ids: list.map((e) => e.id), content, note: "" })
      .select("id,target_role_id,created_at,source_topic_ids,content,note").single();
    if (saved.error) throw new Error(saved.error.message);
    return Response.json(saved.data);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}