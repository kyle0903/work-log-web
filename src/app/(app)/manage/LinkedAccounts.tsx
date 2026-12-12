"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface Identity { id: string; email: string }

// Every Google account linked here signs in as the same user, so they all see
// the same data. Linking needs "Manual linking" enabled in Supabase Auth.
export function LinkedAccounts() {
  const failed = useSearchParams().get("link") === "failed";
  const [identities, setIdentities] = useState<Identity[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    createClient().auth.getUserIdentities().then(({ data, error }) => {
      if (error) return setError(error.message);
      setIdentities((data?.identities ?? []).map((i) => ({
        id: i.identity_id,
        email: String(i.identity_data?.email ?? i.provider),
      })));
    });
  }, []);

  async function link() {
    const { error } = await createClient().auth.linkIdentity({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=/manage` },
    });
    if (error) setError(error.message);
  }

  return (
    <section className="card rise" style={{ display: "flex", flexDirection: "column", gap: 12, ["--d" as string]: ".05s" }}>
      <h2 style={{ fontSize: 20, fontWeight: 700 }}>登入帳號</h2>
      <p style={{ fontSize: 15, color: "var(--text-2)" }}>
        連結在這裡的 Google 帳號都能登入，看到的是同一份資料。
      </p>
      {identities && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          {identities.map((i) => (
            <li key={i.id} style={{ fontSize: 15, padding: "10px 14px", background: "var(--bg-alt)", borderRadius: "var(--radius-sm)" }}>
              {i.email}
            </li>
          ))}
        </ul>
      )}
      <div>
        <button className="btn btn-primary" onClick={link}>連結另一個 Google 帳號</button>
      </div>
      {(failed || error) && (
        <p role="alert" style={{ fontSize: 14, color: "var(--rose-ink)" }}>
          {error || "連結沒有完成。那個 Google 帳號可能已經是另一個使用者，或 Supabase 尚未開啟 Manual linking。"}
        </p>
      )}
    </section>
  );
}
