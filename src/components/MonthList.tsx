// One month of work, grouped by project (SPEC §5.2). Conclusions are bold.
import { shortDate } from "@/lib/dates";
import { isConclusion } from "@/lib/entry-text";
import { monthOf } from "@/lib/report";
import type { Entry, Project } from "@/lib/types";
import s from "./MonthList.module.css";

interface Props {
  month: string;           // "YYYY-MM"
  entries: Entry[];
  projects: Project[];
}

export function MonthList({ month, entries, projects }: Props) {
  const inMonth = entries.filter((e) => monthOf(e.date) === month)
    .sort((a, b) => a.date.localeCompare(b.date) || a.position - b.position);

  const groups = projects.flatMap((project) => {
    const list = inMonth.filter((e) => e.project_id === project.id);
    return list.length ? [{ project, list }] : [];
  });

  if (!groups.length) return <p className={s.empty}>這個月沒有紀錄。</p>;

  return (
    <div className={s.groups}>
      {groups.map(({ project, list }) => (
        <section key={project.id} className={s.group}>
          <h3 className={s.head}>
            <span className={s.dot} style={{ background: `var(--${project.color}-ink)` }} aria-hidden="true" />
            {project.name}
            <span className={s.sub}>{new Set(list.map((e) => e.date)).size} 天 · {list.length} 件</span>
          </h3>
          <ul className={s.items}>
            {list.map((e) => (
              <li key={e.id} className={s.single}>
                <span className={s.date}>{shortDate(e.date)}</span>
                {isConclusion(e.detail) ? <strong>{e.detail}</strong> : <span>{e.detail}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
