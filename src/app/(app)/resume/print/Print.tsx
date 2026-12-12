"use client";

// 104 print page (SPEC §5.3, §8). The user saves it as PDF and uploads it to 104.
import { useEffect, useState } from "react";
import { loadResumeVersion } from "@/lib/data";
import { ResumePaper } from "@/components/ResumePaper";
import s from "./print.module.css";

export function Print() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadResumeVersion>> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const id = new URLSearchParams(window.location.search).get("v") ?? "";
    loadResumeVersion(id).then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);

  if (error) return <p className={s.error} role="alert">{error}</p>;
  if (!data) return <p className={s.muted}>載入中…</p>;
  const { version, profile, roles } = data;
  if (!version) return <p className={s.muted}>找不到這個版本。</p>;

  return (
    <div className={s.wrap}>
      <div className={s.bar}>
        <span className={s.muted}>列印時選「另存為 PDF」，再上傳到 104 的「AI 掃描履歷」。</span>
        <button className="btn btn-primary" onClick={() => window.print()}>列印</button>
      </div>
      <ResumePaper content={version.content} profile={profile} roleName={roles.find((r) => r.id === version.target_role_id)?.name} />
    </div>
  );
}
