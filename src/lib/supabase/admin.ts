import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client for the read-only export (the agent has no session, so
 * RLS cannot apply). Bypasses RLS: every query must filter by exportUserId().
 * Server only; the key must never get a NEXT_PUBLIC_ prefix.
 */
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Whose data the export serves (single user, SPEC §1). */
export function exportUserId() {
  const id = process.env.EXPORT_USER_ID;
  if (!id) throw new Error("EXPORT_USER_ID is not set");
  return id;
}
