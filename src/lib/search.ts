/**
 * How well `query` matches `name`: 2 = contains it, 1 = its characters appear
 * in order ("az析" → "Azure解析"), 0 = no match. Case and spaces are ignored.
 */
export function matchScore(query: string, name: string) {
  const q = query.toLowerCase().replace(/\s+/g, "");
  const n = name.toLowerCase().replace(/\s+/g, "");
  if (!q) return 2;
  if (n.includes(q)) return 2;
  let i = 0;
  for (const c of n) if (c === q[i]) i++;
  return i === q.length ? 1 : 0;
}
