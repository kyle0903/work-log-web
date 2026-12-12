"use client";

import { useState } from "react";
import { deleteRow, insertRow, updateRow } from "@/lib/data";
import type { Skill } from "@/lib/types";
import { InlineInput } from "./InlineInput";
import type { PanelProps } from "./Manage";
import s from "./manage.module.css";

const splitAliases = (v: string) => [...new Set(v.split(/[,，、]/).map((x) => x.trim()).filter(Boolean))];

// The skill dictionary: one official name per skill (written the way 104
// writes it) plus aliases, so "ReactJS" and "React" count as one skill. The
// résumé AI writes skill names the way they are written here.
export function SkillsPanel({ data, fail, run }: PanelProps) {
  const [name, setName] = useState("");

  const clash = (v: string, self?: string) =>
    data.skills.find((k) => k.id !== self && [k.name, ...k.aliases].some((n) => n.toLowerCase() === v.toLowerCase()));

  const add = async () => {
    const v = name.trim();
    if (!v) return;
    const c = clash(v);
    if (c) return fail(`「${v}」已經在字典裡了（${c.name}）`);
    if (await run(() => insertRow("skills", { name: v }))) setName("");
  };

  const save = async (k: Skill, patch: Partial<Skill>) => {
    for (const n of [patch.name, ...(patch.aliases ?? [])].filter(Boolean) as string[]) {
      const c = clash(n, k.id);
      if (c) { fail(`「${n}」已經是「${c.name}」的名稱或別名`); throw new Error("clash"); }
    }
    if (!(await run(() => updateRow("skills", k.id, patch)))) throw new Error("save failed");
  };

  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <h2 className={s.cardTitle}>技能字典</h2>
        <p className={s.muted}>正式名稱盡量照 104 的寫法；別名用逗號分隔。產生履歷時，AI 會照這裡的寫法寫技能名稱。</p>
      </div>

      {data.skills.length === 0 ? (
        <p className={s.muted}>字典還是空的。</p>
      ) : (
        <ul className={s.list}>
          <li className={`${s.skillItem} ${s.listHead}`} aria-hidden="true"><span>正式名稱</span><span>別名</span><span /></li>
          {data.skills.map((k) => (
            <li key={k.id} className={s.skillItem}>
              <InlineInput value={k.name} label="正式名稱" onCommit={(v) => save(k, { name: v })} />
              <InlineInput value={k.aliases.join(", ")} label={`${k.name} 的別名`} placeholder="例如 ReactJS, react.js"
                onCommit={(v) => save(k, { aliases: splitAliases(v) })} />
              <div className={s.actions}>
                <button className={`btn btn-ghost ${s.danger}`} onClick={() => run(() => deleteRow("skills", k.id))}>刪除</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className={s.addRow} onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="input" placeholder="新增技能，例如 Python" value={name} onChange={(e) => setName(e.target.value)} aria-label="新增技能" />
        <button className="btn btn-primary" type="submit">新增</button>
      </form>
    </section>
  );
}
