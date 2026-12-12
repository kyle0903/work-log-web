// The résumé as a sheet of paper, in the order and with the fields of a 104
// résumé (SPEC §5.3, §8), so the printed PDF reads the same as the 104 page.
// The résumé page shows it as a live preview, with slots for sources, edit
// boxes and copy buttons; the print page prints it as is.
import type { ReactNode } from "react";
import { area, duration, period, techBackground, totalYears } from "@/lib/resume";
import type { Profile, ResumeContent, WorkPoint } from "@/lib/types";
import s from "./ResumePaper.module.css";

export type PaperField = "intro" | "work" | "skills" | "autobiography";
type Editable = "summary" | "highlights" | "tags" | "skills" | "autobiography";

interface Props {
  content: ResumeContent;
  profile: Profile;
  roleName?: string;
  /** Replaces a work point (sources popover, edit box). */
  point?: (w: WorkPoint, i: number) => ReactNode;
  /** Edit boxes that replace the matching text. */
  edit?: Partial<Record<Editable, ReactNode>>;
  /** Something at the end of a field's heading (copy button). */
  action?: (field: PaperField) => ReactNode;
}

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

export function ResumePaper({ content: c, profile: p, roleName, point, edit = {}, action }: Props) {
  const { basic: b, current_job: job, job_preferences: pref } = p;
  const top = p.educations[0];
  const wanted = roleName || pref.titles;

  return (
    <article className={s.paper}>
      <header className={s.top}>
        <div className={s.nameRow}>
          <h1 className={s.name}>{b.name}</h1>
          {b.englishName && <span className={s.en}>{b.englishName}</span>}
          {action && <span className={s.topAction}>{action("intro")}</span>}
        </div>
        <div className={s.facts}>
          {job.company && <p>{job.company}　{job.title}</p>}
          {top && <p>{top.school}　{top.department}　{top.degree}畢業</p>}
          <p className={s.muted}>
            {[area(b.address), totalYears(p), wanted && `希望職稱：${wanted}`].filter(Boolean).join("　·　")}
          </p>
        </div>
        {edit.summary ?? (c.summary && <p className={s.summary}>{c.summary}</p>)}
        {c.skills.length > 0 && (
          <div className={s.block}>
            <p className={s.blockTitle}>技術背景</p>
            {techBackground(c).map((l, i) => <p key={i}>{l}</p>)}
          </div>
        )}
        {(edit.highlights || c.highlights.length > 0) && (
          <div className={s.block}>
            <p className={s.blockTitle}>實務亮點</p>
            {edit.highlights ?? <ul className={s.ul}>{c.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>}
          </div>
        )}
      </header>

      <Section title="個人資料">
        <Pairs pairs={[
          ["", [b.gender, b.age, b.military].filter(Boolean).join("　")], ["就業狀態", b.jobStatus],
          ["主要手機", b.phone], ["E-mail", b.email], ["通訊地址", b.address], ["英文姓名", b.englishName],
          ["聯絡電話", b.homePhone], ["聯絡方式", b.contactTime], ["駕駛執照", b.driverLicense], ["交通工具", b.transport],
        ]} />
      </Section>

      <Section title="求職條件">
        <Pairs pairs={[
          ["希望性質", pref.type], ["上班時段", pref.shift], ["可上班日", pref.startDate], ["希望待遇", pref.salary],
          ["希望地點", pref.locations], ["遠端工作", pref.remote], ["希望職稱", pref.titles], ["希望職類", pref.categories],
        ]} />
        {pref.description && <p className={s.line}><span className={s.label}>工作內容</span>{pref.description}</p>}
      </Section>

      <Section title="工作經驗" note={totalYears(p)} action={action?.("work")}>
        <Job title={job.title} company={job.company} industry={job.industry} category={job.category} location={job.location}
          when={period(job.start, "", "仍在職")} intro={job.intro}>
          <ul className={s.ul}>
            {c.work.map((w, i) => (
              <li key={i}>{point ? point(w, i) : <>{w.title && <strong>{w.title}：</strong>}{w.text}</>}</li>
            ))}
          </ul>
          {edit.tags ?? (c.tags.length > 0 && <p className={s.tags}>{c.tags.map((t) => `#${t}`).join(" ")}</p>)}
        </Job>
        {p.past_jobs.map((j, i) => (
          <Job key={i} title={j.title} company={j.company} industry={j.industry} category={j.category} location={j.location}
            when={`${period(j.start, j.end)}　${duration(j.start, j.end)}`} intro={j.intro}>
            <ul className={s.ul}>{lines(j.description).map((l, k) => <li key={k}>{l}</li>)}</ul>
            {j.tags && <p className={s.tags}>{j.tags}</p>}
          </Job>
        ))}
      </Section>

      <Section title="專長" action={action?.("skills")}>
        {edit.skills ?? c.skills.map((g, i) => (
          <div key={i} className={s.skillGroup}>
            {g.category && <p className={s.skillCat}>{g.category}</p>}
            {g.items.map((item, k) => <p key={k}>{item}</p>)}
          </div>
        ))}
      </Section>

      {p.side_projects.length > 0 && (
        <Section title="專案成就">
          {p.side_projects.map((x, i) => (
            <div key={i} className={s.item}>
              <p className={s.itemHead}><strong>{x.name}</strong><span className={s.period}>{period(x.start, x.end)}</span></p>
              <ul className={s.ul}>{lines(x.description).map((l, k) => <li key={k}>{l}</li>)}</ul>
              {x.url && <p className={s.url}>{x.url}</p>}
            </div>
          ))}
        </Section>
      )}

      <Section title="自傳" action={action?.("autobiography")}>
        {edit.autobiography ?? <Autobiography text={c.autobiography} />}
      </Section>

      {p.educations.length > 0 && (
        <Section title="學歷">
          {p.educations.map((e, i) => (
            <div key={i} className={s.item}>
              <p className={s.itemHead}>
                <strong>{e.school}</strong>{i === 0 && <span className={s.muted}>（最高學歷）</span>}
                <span className={s.period}>{period(e.start, e.end)}</span>
              </p>
              <p className={s.muted}>{e.department}　{e.degree}畢業</p>
            </div>
          ))}
        </Section>
      )}

      {p.languages.length > 0 && (
        <Section title="語文能力">
          {p.languages.map((l, i) => (
            <p key={i} className={s.line}>
              <strong className={s.label}>{l.language}</strong>
              聽/{l.listening}　說/{l.speaking}　讀/{l.reading}　寫/{l.writing}
            </p>
          ))}
        </Section>
      )}

      {p.certificates.length > 0 && (
        <Section title="資格認證">
          {p.certificates.map((x, i) => (
            <div key={i} className={s.cert}>
              {x.issuer && <p className={s.muted}>{x.issuer}</p>}
              <p>{x.name}</p>
            </div>
          ))}
        </Section>
      )}
    </article>
  );
}

function Section({ title, note, action, children }: { title: string; note?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={s.section}>
      <h2 className={s.h2}>
        <span>{title}</span>
        {note && <span className={s.note}>{note}</span>}
        {action}
      </h2>
      {children}
    </section>
  );
}

/** Label/value pairs in two columns; empty values are left out. */
function Pairs({ pairs }: { pairs: [string, string][] }) {
  return (
    <dl className={s.dl}>
      {pairs.filter(([, v]) => v).map(([k, v]) => (
        <div key={k || v} className={k ? undefined : s.wide}>
          {k && <dt>{k}</dt>}
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Job({ title, company, industry, category, location, when, intro, children }: {
  title: string; company: string; industry: string; category: string; location: string; when: string; intro: string; children: ReactNode;
}) {
  return (
    <div className={s.item}>
      <p className={s.itemHead}><strong>{title}</strong><span className={s.period}>{when}</span></p>
      <p>{company}{industry && <span className={s.muted}>（{industry}）</span>}</p>
      {(category || location) && <p className={s.muted}>{[category, location].filter(Boolean).join("　")}</p>}
      {intro && <p className={s.intro}>{intro}</p>}
      {children}
    </div>
  );
}

/** Paragraphs; a line that is only 【標題】 becomes a heading. */
function Autobiography({ text }: { text: string }) {
  return (
    <div className={s.auto}>
      {text.split(/\n\s*\n/).map((para, i) => (
        <p key={i}>
          {para.split("\n").map((line, k) => /^【.*】$/.test(line.trim())
            ? <strong key={k} className={s.autoHead}>{line.trim()}</strong>
            : <span key={k}>{line}{"\n"}</span>)}
        </p>
      ))}
    </div>
  );
}
