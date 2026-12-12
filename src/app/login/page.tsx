import { Suspense } from "react";
import { LoginButton } from "./LoginButton";

export default function LoginPage() {
  return (
    <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div className="rise" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 20 }}>
        <p style={{ fontSize: 17, fontWeight: 600, color: "var(--text-2)" }}>履歷日誌</p>
        <h1 style={{ fontSize: 64, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.05 }}>紀錄，即履歷。</h1>
        <p style={{ fontSize: 18, color: "var(--text-2)" }}>用 Google 帳號登入，繼續今天的紀錄。</p>
        <Suspense>
          <LoginButton />
        </Suspense>
      </div>
    </main>
  );
}
