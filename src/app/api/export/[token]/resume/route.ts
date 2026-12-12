// GET /api/export/[token]/resume — the main résumé as Markdown: the newest
// version from the résumé page, without contact details.
import { notFound } from "next/navigation";
import { createAdminClient, exportUserId } from "@/lib/supabase/admin";
import { exportHeaders, tokenMatches } from "@/lib/export";
import { maskClients } from "@/lib/mask-clients";
import { normalizeProfile, PROFILE_COLUMNS } from "@/lib/profile";
import { normalizeVersion, resumeMd } from "@/lib/resume";
import type { Profile, ResumeVersion } from "@/lib/types";

export async function GET(_request: Request, ctx: RouteContext<"/api/export/[token]/resume">) {
  const { token } = await ctx.params;
  if (!tokenMatches(token, process.env.EXPORT_TOKEN)) notFound();

  const db = createAdminClient();
  const uid = exportUserId();
  const [version, profile, roles, aliases] = await Promise.all([
    db.from("resume_versions").select("id,target_role_id,created_at,source_topic_ids,content,note")
      .eq("user_id", uid).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("profile").select(PROFILE_COLUMNS).eq("user_id", uid).maybeSingle(),
    db.from("target_roles").select("id,name").eq("user_id", uid),
    db.from("client_aliases").select("name,alias").eq("user_id", uid).eq("enabled", true),
  ]);
  for (const r of [version, profile, roles, aliases]) if (r.error) throw new Error(r.error.message);

  const headers = exportHeaders("text/markdown; charset=utf-8");
  if (!version.data) return new Response("# 履歷\n\n還沒有產生過履歷。\n", { headers });

  // The agent has no use for contact details.
  const p = normalizeProfile(profile.data as Partial<Profile> | null);
  const safe: Profile = { ...p, basic: { ...p.basic, email: "", phone: "", homePhone: "", address: "", contactTime: "" } };
  const v = normalizeVersion(version.data as ResumeVersion);
  const roleName = (roles.data ?? []).find((r) => r.id === v.target_role_id)?.name ?? "";
  return new Response(maskClients(resumeMd(v.content, safe, roleName), aliases.data ?? []), { headers });
}
