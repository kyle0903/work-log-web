import type { ClientAlias } from "./types.ts";

/**
 * Replaces every client name with its alias (longest names first, ignoring
 * case: records write both "KPMG" and "kpmg"), so the AI vendor never sees them.
 */
export function maskClients<T>(value: T, aliases: Pick<ClientAlias, "name" | "alias">[]): T {
  const inJson = (s: string) => JSON.stringify(s).slice(1, -1);
  const regex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let json = JSON.stringify(value);
  for (const a of [...aliases].sort((x, y) => y.name.length - x.name.length)) {
    if (!a.name.trim()) continue;
    const alias = inJson(a.alias);
    json = json.replace(new RegExp(regex(inJson(a.name)), "gi"), () => alias);
  }
  return JSON.parse(json) as T;
}
