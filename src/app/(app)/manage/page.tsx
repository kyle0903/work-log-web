import { Suspense } from "react";
import { Manage } from "./Manage";

export default function Page() {
  return (
    <Suspense fallback={<p style={{ color: "var(--text-2)", padding: "40px 0" }}>載入中…</p>}>
      <Manage />
    </Suspense>
  );
}
