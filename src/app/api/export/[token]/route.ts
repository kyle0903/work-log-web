// GET /api/export/[token] — read-only work data for an AI agent (README「AI
// agent 怎麼讀取資料」). src/proxy.ts only lets a matching token through; the
// check here is a second line of defence.
import { notFound } from "next/navigation";
import type { NextRequest } from "next/server";
import { createAdminClient, exportUserId } from "@/lib/supabase/admin";
import {
  addDays, buildExport, exportHeaders, parseQuery, todayIn, tokenMatches, toMarkdown, UPCOMING_DAYS, type ExportSource,
} from "@/lib/export";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/export/[token]">) {
  const { token } = await ctx.params;
  if (!tokenMatches(token, process.env.EXPORT_TOKEN)) notFound();

  const today = todayIn();
  const query = parseQuery(request.nextUrl.searchParams, today);
  if ("error" in query) return new Response(query.error, { status: 400, headers: exportHeaders("text/plain; charset=utf-8") });

  const db = createAdminClient();
  const uid = exportUserId();
  const [projects, entries, tasks, aliases] = await Promise.all([
    db.from("projects").select("id,name").eq("user_id", uid),
    db.from("entries").select("date,position,project_id,detail")
      .eq("user_id", uid).gte("date", query.since).lte("date", query.until),
    db.from("tasks").select("date,project_id,content,done")
      .eq("user_id", uid).eq("done", false).lte("date", addDays(today, UPCOMING_DAYS)),
    db.from("client_aliases").select("name,alias").eq("user_id", uid).eq("enabled", true),
  ]);
  for (const r of [projects, entries, tasks, aliases]) if (r.error) throw new Error(r.error.message);

  const data = buildExport({
    projects: projects.data, entries: entries.data, tasks: tasks.data, aliases: aliases.data,
  } as ExportSource, query, today);

  return query.format === "md"
    ? new Response(toMarkdown(data), { headers: exportHeaders("text/markdown; charset=utf-8") })
    : Response.json(data, { headers: exportHeaders("application/json; charset=utf-8") });
}
