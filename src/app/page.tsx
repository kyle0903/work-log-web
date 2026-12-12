// Landing page for signed-out visitors (SPEC §5, §9; design/landing.dc.html).
// Signed-in users never see it: the proxy sends them on to /today.
import type { CSSProperties } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { LoginButton } from "./login/LoginButton";
import { CopyDemo } from "./CopyDemo";
import s from "./landing.module.css";

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

const ROWS = [
  { p: "SAFE3", tone: "sage", t: "排程匯出", d: "解決匯出太慢問題" },
  { p: "SAFE3", tone: "sage", t: "Nginx升級", d: "更新設定並驗證反向代理" },
  { p: "FC", tone: "apricot", t: "FC打包", d: "調整安裝包相依套件" },
  { p: "內部", tone: "lavender", t: "週會報告", d: "整理本週進度" },
];

// December 2026 starts on a Tuesday; the bars mark busy days.
const BUSY: Record<number, string> = {
  1: "#7FB79A", 2: "#7FB79A", 3: "#F0A877", 4: "#7FB79A", 8: "#ABA3EE", 9: "#7FB79A",
  10: "#F0A877", 11: "#8DB5CF", 15: "#ABA3EE", 16: "#7FB79A", 17: "#8DB5CF",
};
const CAL = Array.from({ length: 35 }, (_, i) => (i >= 1 && i <= 31 ? i : 0));
const MARKED = [2, 3, 8, 10, 15, 16, 17, 22, 24];
const SKILLS = ["Python", "Django", "Nginx", "Elasticsearch", "Logstash", "ETL", "Docker", "Linux"];
const BARS = [
  { name: "SAFE3", col: "2 / 9", c: "var(--mist-ink)" },
  { name: "Grok解析", col: "2 / 8", c: "#8DB5CF" },
  { name: "FC", col: "4 / 9", c: "var(--mist-ink)" },
  { name: "SLB", col: "4 / 8", c: "#8DB5CF" },
];
const RAW = [
  { d: "07/22", t: "排程匯出bug：理解問題" },
  { d: "07/23", t: "排程匯出bug：解決匯出太慢問題（ETA ~22 小時 → ~30 分鐘）" },
  { d: "07/23", t: "排程匯出bug：解決 queue 重發失敗任務沒有清理，造成無限輪迴" },
];
const SECTIONS = [
  { n: "基本資料", w: "55%", bar: "#CFE3D6" },
  { n: "學歷", w: "70%", bar: "#F6D3B5" },
  { n: "工作經歷", w: "90%", bar: "#D6D2F5" },
  { n: "專長", w: "60%", bar: "#C9DFEE" },
  { n: "自傳", w: "80%", bar: "#EFC9D5" },
];

/** Thin-line icon in a 48px rounded square (SPEC §9). */
function Icon({ ink, bg = "#FFFFFF", children }: { ink: string; bg?: string; children: React.ReactNode }) {
  return (
    <span className={s.icon} style={{ background: bg }} aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}

export default function Landing() {
  return (
    <div className={s.page}>
      <nav className={`${s.nav} ${s.in}`}>
        <div className={s.navInner}>
          <a href="#top" className={s.brand}>履歷日誌</a>
          <div className={s.navLinks}>
            <a href="#features">功能</a>
            <a href="#ai">AI 轉換</a>
            <a href="#export">匯出</a>
          </div>
          <Link href="/login" className="btn btn-primary">開始使用</Link>
        </div>
      </nav>

      {/* Hero */}
      <section id="top" className={s.hero}>
        <div className={s.heroInner}>
          <p className={`${s.eyebrow} ${s.in}`} style={v({ "--d": ".1s" })}>工作日誌 × AI 履歷</p>
          <h1 className={`${s.h1} ${s.in}`} style={v({ "--d": ".2s" })}>紀錄，即履歷。</h1>
          <p className={`${s.lead} ${s.in}`} style={v({ "--d": ".35s" })}>每天寫下做了什麼，需要時一鍵整理成 104 能直接使用的履歷。</p>
          <div className={`${s.ctas} ${s.in}`} style={v({ "--d": ".5s" })}>
            <Link href="/login" className="btn btn-primary btn-lg">開始記錄</Link>
            <a href="#ai" className={s.more}>看看怎麼運作 ›</a>
          </div>

          <div className={`${s.shotWrap} ${s.in}`} style={v({ "--d": ".65s" })}>
            <div className={`${s.shot} ${s.tilt}`}>
              <div className={s.titleBar}>
                <span /><span /><span />
                <em>履歷日誌</em>
              </div>
              <div className={s.app}>
                <div className={s.side}>
                  {["今日", "報表", "履歷", "個人資料", "管理"].map((t, i) => (
                    <span key={t} className={i ? undefined : s.sideOn}>{t}</span>
                  ))}
                </div>
                <div className={s.cols}>
                  <div className={s.today}>
                    <div className={s.todayHead}><b>今天做了什麼</b><span>12/9 週三</span></div>
                    {ROWS.map((r, i) => (
                      <div key={r.t} className={`${s.row} ${s.in}`} style={v({ "--d": `${(0.9 + i * 0.12).toFixed(2)}s` })}>
                        <span>
                          <span className={s.tag} style={{ background: `var(--${r.tone})`, color: `var(--${r.tone}-ink)` }}>{r.p}</span>
                          <b>{r.t}</b>
                        </span>
                        <span className={s.muted}>{r.d}</span>
                      </div>
                    ))}
                    <div className={s.todayFoot}><span className={s.muted}>+ 新增一列</span><span className={s.fakeBtn}>儲存紀錄</span></div>
                  </div>
                  <div className={s.cal}>
                    <b className={s.calTitle}>12 月</b>
                    <div className={s.week}>{["一", "二", "三", "四", "五", "六", "日"].map((d) => <span key={d}>{d}</span>)}</div>
                    <div className={s.days}>
                      {CAL.map((n, i) => (
                        <div key={i} className={s.day}>
                          <span className={n === 9 ? s.dayToday : undefined} style={{ visibility: n ? undefined : "hidden" }}>{n || "·"}</span>
                          <span className={s.dayBar} style={{ background: BUSY[n] ?? "transparent" }} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statement */}
      <section className={`${s.section} ${s.white}`}>
        <div className={s.inner}>
          {["每天一分鐘。", "每月一份成果。", "需要時，一份履歷。"].map((t) => <p key={t} className={`${s.h2} ${s.statement} ${s.fill}`}>{t}</p>)}
        </div>
      </section>

      {/* Features */}
      <section id="features" className={`${s.section} ${s.alt}`}>
        <div className={s.inner}>
          <div className={`${s.head} ${s.reveal}`}>
            <h2 className={s.h2}>一處搞定。</h2>
            <p className={s.lead}>待辦、紀錄、報表與履歷各自一頁，資料共用同一份。</p>
          </div>
          <div className={s.bento}>
            <div className={`${s.card} ${s.wide} ${s.reveal}`} style={{ background: "var(--sage)" }}>
              <Icon ink="var(--sage-ink)"><path d="M4 6h11M4 12h11M4 18h6" /><path d="M15 18l2.5 2.5L22 16" /></Icon>
              <h3 className={s.h3}>每日紀錄</h3>
              <p className={s.lead}>選專案，寫一行，十秒寫完。一件事告一段落，就標成結論。</p>
              <div className={s.notes}>
                <div className={s.pop} style={v({ "--i": 4 })}><span className={s.muted}>測試機驗證與回滾腳本</span></div>
                <div className={s.pop} style={v({ "--i": 10 })}><b style={{ color: "var(--sage-ink)" }}>結論：</b><span className={s.muted}>完成 Nginx 離線升級，支援新舊架構</span></div>
              </div>
            </div>

            <div className={`${s.card} ${s.reveal}`} style={{ background: "var(--apricot)" }}>
              <Icon ink="var(--apricot-ink)"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></Icon>
              <h3 className={s.h3}>行事曆</h3>
              <p className={s.lead}>拖曳改期，完成即入帳。</p>
              <div className={s.mini}>
                {Array.from({ length: 28 }, (_, i) => (
                  <div key={i} className={s.pop} style={v({ "--i": i, background: MARKED.includes(i) ? "var(--apricot-ink)" : "#FFFFFF" })} />
                ))}
              </div>
            </div>

            <div className={`${s.card} ${s.reveal}`} style={{ background: "var(--lavender)" }}>
              <Icon ink="var(--lavender-ink)"><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="7.5" r="1.25" /></Icon>
              <h3 className={s.h3}>技能字典</h3>
              <p className={s.lead}>名稱對齊 104，AI 照著寫。</p>
              <div className={s.chips}>
                {SKILLS.map((n, i) => <span key={n} className={s.pop} style={v({ "--i": i * 2 })}>{n}</span>)}
              </div>
            </div>

            <div className={`${s.card} ${s.wide} ${s.reveal}`} style={{ background: "var(--mist)" }}>
              <Icon ink="var(--mist-ink)"><path d="M4 7h10M8 12h12M4 17h8" /></Icon>
              <h3 className={s.h3}>專案時間軸</h3>
              <p className={s.lead}>每個專案做了多久，一眼看完。</p>
              <div className={s.timeline}>
                <div className={s.tlRow}><span />{["5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"].map((m) => <span key={m} className={s.tlMonth}>{m}</span>)}</div>
                {BARS.map((b, i) => (
                  <div key={b.name} className={s.tlRow}>
                    <span className={s.tlName}>{b.name}</span>
                    <div className={`${s.tlBar} ${s.grow}`} style={v({ "--i": i, gridColumn: b.col, background: b.c })} />
                  </div>
                ))}
              </div>
            </div>

            <div className={`${s.card} ${s.reveal}`} style={{ background: "var(--surface)" }}>
              <Icon ink="var(--text)" bg="var(--bg-alt)"><path d="M8 4v14M4 14l4 4 4-4M16 20V6M12 10l4-4 4 4" /></Icon>
              <h3 className={s.h3}>MD 進出</h3>
              <p className={s.lead}>逐日匯出、原樣匯回，不掉資料。</p>
              <p className={`${s.file} ${s.pop}`} style={v({ "--i": 6 })}>work-log.md</p>
            </div>

            <div className={`${s.card} ${s.reveal}`} style={{ background: "var(--rose)" }}>
              <Icon ink="var(--rose-ink)"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></Icon>
              <h3 className={s.h3}>客戶遮蔽</h3>
              <p className={s.lead}>客戶名稱先換成泛稱，才交給 AI。</p>
              <p className={s.maskDemo}>某金控 → <span className={s.mark}>金融業客戶</span></p>
            </div>

            <div className={`${s.card} ${s.reveal}`} style={{ background: "var(--accent-soft)" }}>
              <Icon ink="var(--accent)"><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M9 7V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V7M3 13h18" /></Icon>
              <h3 className={s.h3}>多組職位</h3>
              <p className={s.lead}>同一份紀錄，依職位各寫一份。</p>
              <div className={s.roles}><span className={s.roleOn}>後端工程師</span><span className={s.roleOff}>SRE</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* AI */}
      <section id="ai" className={`${s.section} ${s.white}`}>
        <div className={s.inner}>
          <div className={`${s.head} ${s.reveal}`}>
            <h2 className={s.h2}>三行變一條。</h2>
            <p className={s.lead}>AI 把零散紀錄整理成「動作、成果、數字」的履歷條列，每條都查得到出處。</p>
          </div>
          <div className={s.two}>
            <div className={`${s.panel} ${s.reveal}`}>
              <p className={s.panelLabel}>原始紀錄</p>
              {RAW.map((x, i) => (
                <p key={i} className={`${s.raw} ${s.pop}`} style={v({ "--i": i * 6 })}><span className={s.muted}>{x.d}</span>{x.t}</p>
              ))}
            </div>
            <div className={`${s.panel} ${s.reveal}`}>
              <p className={`${s.panelLabel} ${s.aiLabel}`}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></svg>
                AI 履歷條列
              </p>
              <p className={s.result}>
                重構排程匯出流程，吞吐量由每秒 28.8 筆提升至約 1,400 筆，匯出時間從約 22 小時<span className={s.mark}>縮短為 30 分鐘</span>，並修正失敗任務重送造成的無限迴圈。
              </p>
              <p className={s.muted}>來源：3 筆紀錄 · 07/22–07/23</p>
            </div>
          </div>
          <div className={`${s.two} ${s.stats} ${s.reveal}`}>
            <div>
              <p className={s.big}><span className={s.count} style={v({ "--num": 48 })} /><small>倍</small></p>
              <p className={s.lead}>匯出吞吐量提升</p>
            </div>
            <div>
              <p className={s.big}><span className={s.count} style={v({ "--num": 30 })} /><small>分鐘</small></p>
              <p className={s.lead}>原本約需 22 小時</p>
            </div>
          </div>
        </div>
      </section>

      {/* Export */}
      <section id="export" className={`${s.section} ${s.alt}`}>
        <div className={s.inner}>
          <div className={`${s.head} ${s.reveal}`}>
            <h2 className={s.h2}>直送 104。</h2>
            <p className={s.lead}>輸出 104 掃描友善的 PDF；掃描對不上的欄位，逐欄複製貼上。</p>
          </div>
          <div className={s.two}>
            <div className={`${s.card} ${s.reveal}`} style={{ background: "var(--surface)" }}>
              <Icon ink="var(--rose-ink)" bg="var(--rose)"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></Icon>
              <h3 className={s.h3}>PDF 匯出</h3>
              <p className={`${s.lead} ${s.gapBelow}`}>一欄式版面，段落照 104 欄位排列。</p>
              {SECTIONS.map((x, i) => (
                <div key={x.n} className={s.secRow}>
                  <b>{x.n}</b>
                  <div className={`${s.secBar} ${s.grow}`} style={v({ "--i": i, width: x.w, background: x.bar })} />
                </div>
              ))}
            </div>
            <div className={`${s.card} ${s.reveal}`} style={{ background: "var(--surface)" }}>
              <Icon ink="var(--accent)" bg="var(--accent-soft)"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 012-2h9" /></Icon>
              <h3 className={s.h3}>逐欄複製</h3>
              <p className={`${s.lead} ${s.gapBelow}`}>每個欄位一個按鈕，點一下試試。</p>
              <CopyDemo names={SECTIONS.map((x) => x.n)} />
            </div>
          </div>
        </div>
      </section>

      {/* Start */}
      <section id="start" className={s.start}>
        <div className={`${s.startInner} ${s.reveal}`}>
          <h2 className={`${s.h1} ${s.zoom}`}>今天開始。</h2>
          <p className={s.lead}>從第一行紀錄開始，履歷會自己長出來。</p>
          <Suspense><LoginButton /></Suspense>
        </div>
        <footer className={s.footer}>履歷日誌 · 個人工作紀錄與履歷工具</footer>
      </section>
    </div>
  );
}
