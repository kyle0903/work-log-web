import { Suspense } from "react";
import { Today } from "./Today";

// Today reads the current date and creates row ids while rendering, so it
// can't be prerendered: it streams in behind this boundary.
export default function Page() {
  return (
    <Suspense fallback={<p style={{ color: "var(--text-2)", padding: "40px 0" }}>載入中…</p>}>
      <Today />
    </Suspense>
  );
}
