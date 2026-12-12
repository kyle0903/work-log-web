import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Google OAuth returns here with ?code=… ; trade it for a session cookie.
// `next` (a path inside the app) says where to go afterwards; default /today.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const next = params.get("next");
  const target = next?.startsWith("/") && !next.startsWith("//") ? next : "/today";
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(target, request.url));
    console.error("[auth/callback] exchangeCodeForSession failed:", error.message);
  }
  // Linking an identity that belongs to another user comes back with an error.
  const reason = params.get("error_description");
  if (reason) console.error("[auth/callback] provider error:", reason);
  return NextResponse.redirect(new URL(`${next === "/manage" ? "/manage?link=failed" : "/login?error=callback"}`, request.url));
}
