import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isAllowedEmail } from "@/lib/allowed";
import { exportToken, tokenMatches } from "@/lib/export";

// Paths reachable without signing in.
const PUBLIC = ["/", "/login", "/auth/callback"];

export async function proxy(request: NextRequest) {
  // Agent export: a valid token passes without a session. A wrong one is
  // treated like any other path, so signed-out callers get the same redirect
  // to /login as for a page that does not exist; nothing shows the endpoint is there.
  const token = exportToken(request.nextUrl.pathname);
  if (token !== null && tokenMatches(token, process.env.EXPORT_TOKEN)) return NextResponse.next();

  let response = NextResponse.next({ request });

  // Refreshes the session cookie on every request (Supabase SSR pattern).
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    },
  );
  const { data: { user } } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC.includes(path);

  if (user && !isAllowedEmail(user.email)) {
    await supabase.auth.signOut();
    const url = new URL("/login?error=forbidden", request.url);
    const redirect = NextResponse.redirect(url);
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }
  if (!user && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  // Signed in: the landing and login pages are only for visitors.
  if (user && (path === "/login" || path === "/")) {
    return NextResponse.redirect(new URL("/today", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|webp)$).*)"],
};
