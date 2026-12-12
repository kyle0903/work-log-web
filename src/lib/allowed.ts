// Only the emails in ALLOWED_EMAILS may use the app (SPEC §1).
export function isAllowedEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  const list = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}
