"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const ERRORS: Record<string, string> = {
  forbidden: "這個 Google 帳號沒有使用權限。",
  callback: "登入沒有完成，請再試一次。",
};

export function LoginButton() {
  const error = useSearchParams().get("error");
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
  }

  return (
    <>
      <button className="btn btn-primary btn-lg" onClick={signIn} disabled={busy} style={{ marginTop: 12 }}>
        使用 Google 登入
      </button>
      {error && ERRORS[error] && (
        <p role="alert" style={{ fontSize: 14, color: "var(--rose-ink)" }}>{ERRORS[error]}</p>
      )}
    </>
  );
}
