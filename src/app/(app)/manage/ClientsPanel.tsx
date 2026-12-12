"use client";

import { useState } from "react";
import { deleteRow, insertRow, updateRow } from "@/lib/data";
import { InlineInput } from "./InlineInput";
import type { PanelProps } from "./Manage";
import s from "./manage.module.css";

// Real client names are swapped for these aliases before anything is sent to
// the AI, so the AI provider never sees them (SPEC §6).
export function ClientsPanel({ data, fail, run }: PanelProps) {
  const [name, setName] = useState("");
  const [alias, setAlias] = useState("");

  const add = async () => {
    const n = name.trim(), a = alias.trim();
    if (!n || !a) return fail("客戶名稱和泛稱都要填");
    if (data.clients.some((c) => c.name === n)) return fail(`「${n}」已經在表裡了`);
    if (await run(() => insertRow("client_aliases", { name: n, alias: a }))) { setName(""); setAlias(""); }
  };

  const save = async (id: string, patch: Record<string, unknown>) => {
    if (!(await run(() => updateRow("client_aliases", id, patch)))) throw new Error("save failed");
  };

  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <h2 className={s.cardTitle}>客戶泛稱</h2>
        <p className={s.muted}>產生履歷前，紀錄裡的客戶名稱會先換成泛稱，AI 和履歷上都不會出現真名。</p>
      </div>

      {data.clients.length > 0 && (
        <ul className={s.list}>
          <li className={`${s.clientItem} ${s.listHead}`} aria-hidden="true"><span>啟用</span><span>紀錄裡的名稱</span><span /><span>換成</span><span /></li>
          {data.clients.map((c) => (
            <li key={c.id} className={s.clientItem}>
              <input type="checkbox" className={s.check} checked={c.enabled} aria-label={`啟用 ${c.name}`}
                onChange={() => run(() => updateRow("client_aliases", c.id, { enabled: !c.enabled }))} />
              <InlineInput value={c.name} label="客戶名稱" onCommit={(v) => save(c.id, { name: v })} />
              <span className={s.muted} aria-hidden="true">→</span>
              <InlineInput value={c.alias} label={`${c.name} 的泛稱`} onCommit={(v) => save(c.id, { alias: v })} />
              <button className={`btn btn-ghost ${s.danger}`} onClick={() => run(() => deleteRow("client_aliases", c.id))}>刪除</button>
            </li>
          ))}
        </ul>
      )}

      <form className={s.addRow} onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="input" placeholder="紀錄裡的名稱，例如 第一金" value={name} onChange={(e) => setName(e.target.value)} aria-label="客戶名稱" />
        <input className="input" placeholder="泛稱，例如 金融業客戶" value={alias} onChange={(e) => setAlias(e.target.value)} aria-label="泛稱" />
        <button className="btn btn-primary" type="submit">新增</button>
      </form>
      <p className={s.hint}>取消勾選「啟用」的客戶會保留真名。</p>
    </section>
  );
}
