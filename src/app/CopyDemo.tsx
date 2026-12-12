"use client";

// The landing page's 逐欄複製 card: the buttons show "已複製" without copying anything.
import { useEffect, useState } from "react";
import s from "./landing.module.css";

export function CopyDemo({ names }: { names: string[] }) {
  const [copied, setCopied] = useState<number | null>(null);

  useEffect(() => {
    if (copied === null) return;
    const t = setTimeout(() => setCopied(null), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  return names.map((n, i) => (
    <div key={n} className={s.copyRow}>
      <b>{n}</b>
      <button type="button" className={`btn ${copied === i ? "btn-primary" : "btn-soft"} ${s.copyBtn}`} onClick={() => setCopied(i)}>
        {copied === i ? "已複製" : "複製"}
      </button>
    </div>
  ));
}
