// GET /api/export/[token]/preferences — job preferences as Markdown, from the
// profile page's 求職條件 and the target roles.
import { notFound } from "next/navigation";
import { createAdminClient, exportUserId } from "@/lib/supabase/admin";
import { exportHeaders, preferencesMd, tokenMatches } from "@/lib/export";
import { maskClients } from "@/lib/mask-clients";
import { normalizeProfile, PROFILE_COLUMNS } from "@/lib/profile";
import type { Profile } from "@/lib/types";

export async function GET(_request: Request, ctx: RouteContext<"/api/export/[token]/preferences">) {
  const { token } = await ctx.params;
  if (!tokenMatches(token, process.env.EXPORT_TOKEN)) notFound();

  const db = createAdminClient();
  const uid = exportUserId();
  const [profile, roles, aliases] = await Promise.all([
    db.from("profile").select(PROFILE_COLUMNS).eq("user_id", uid).maybeSingle(),
    db.from("target_roles").select("name,focus").eq("user_id", uid).order("name"),
    db.from("client_aliases").select("name,alias").eq("user_id", uid).eq("enabled", true),
  ]);
  for (const r of [profile, roles, aliases]) if (r.error) throw new Error(r.error.message);

  const pref = normalizeProfile(profile.data as Partial<Profile> | null).job_preferences;
  const md = maskClients(preferencesMd(pref, roles.data ?? []), aliases.data ?? []);
  return new Response(md, { headers: exportHeaders("text/markdown; charset=utf-8") });
}
