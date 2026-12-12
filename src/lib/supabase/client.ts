import { createBrowserClient } from "@supabase/ssr";

// Browser-side client. Every table has RLS (user_id = auth.uid()), so the
// pages read and write directly with the signed-in user's session.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
