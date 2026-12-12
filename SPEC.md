# 履歷日誌（work-log-web）規格

把桌面版「下班打卡」（`d:\Kyle\projects\work-log`，Electron）改寫成網頁版，並加上「工作紀錄 → AI 履歷」的轉換功能。
設計稿：[design/landing.dc.html](design/landing.dc.html)，線上版 https://claude.ai/artifact/5RgEL7caLyx1bz2gX99jgZ

決策日期：2026-12-09。

---

## 1. 範圍

- **使用者**：只有一個人（擁有者）。資料表一開始就有 `user_id`，以後要開放多人時不用改結構。
- **部署**：雲端，手機與桌機都能開。
- **登入**：Google OAuth，只允許白名單 email（環境變數 `ALLOWED_EMAILS`），其他帳號登入後直接登出並顯示「無存取權」。
- **Electron 版**：不再維護。資料遷移完成後封存。
- **不做**：工時（整個欄位拿掉）、多人協作、舊的 HTML 報表匯出（由「報表」頁取代）、伺服器端產生 PDF（先用瀏覽器列印）。

## 2. 技術選型

| 項目 | 選擇 |
|---|---|
| 框架 | Next.js（App Router、TypeScript） |
| 資料庫與登入 | Supabase（Postgres + Auth + Row Level Security） |
| 部署 | Vercel |
| AI | OpenAI API（`openai` 套件），模型由環境變數 `OPENAI_MODEL` 指定，金鑰只放伺服器端環境變數 `OPENAI_API_KEY`。呼叫集中在 `src/lib/ai.ts`，以後換廠商只改這個檔案 |
| 樣式 | CSS Modules + 一份全域 design tokens（見 §9），不用 UI 套件 |
| 版本控制 | git |

## 3. 資料模型

所有資料表都有 `user_id uuid not null references auth.users`，RLS 規則一律是 `user_id = auth.uid()`。

| 資料表 | 欄位 | 說明 |
|---|---|---|
| `projects` | id, name, color, sort_order, archived | 專案，例如 SAFE3、FC。名稱可以改，兩個專案可以合併 |
| `topics` | id, project_id, name | 主題，例如「排程匯出bug」。同一專案內名稱唯一，可以改名、合併 |
| `skills` | id, name, aliases text[] | 技能字典。`name` 是正式寫法（盡量照 104 技能清單），`aliases` 是別名 |
| `topic_skills` | topic_id, skill_id, status | 技能掛在主題上。`status`：`suggested`（AI 建議）或 `confirmed`（已確認） |
| `entries` | id, date, position, project_id, topic_id?, detail, is_chore, chore_overridden | 每天的一行紀錄。`topic_id` 可以是空的（沒有主題的單件事） |
| `tasks` | id, date, project_id, content, done, entry_id? | 行事曆待辦。勾完成時會在當天新增一筆 entry，並記下 `entry_id` |
| `client_aliases` | id, name, alias, enabled | 客戶名稱 → 泛稱，例如「第一金」→「金融業客戶」。預設 `enabled = true` |
| `profile` | 一人一列：basic jsonb, educations jsonb, past_jobs jsonb, certificates jsonb, languages jsonb, autobiography_settings jsonb | 個人資料頁的內容 |
| `target_roles` | id, name, focus, tone, length | 目標職位，可以有多組，例如「後端工程師」「SRE」 |
| `resume_versions` | id, target_role_id, created_at, source_topic_ids uuid[], content jsonb, note | 每次 AI 產生的結果都存成一版，可以編輯 |

`resume_versions.content` 的結構：

```json
{
  "work": [
    { "project": "SAFE3", "bullets": [ { "text": "…", "source_entry_ids": ["…"] } ] }
  ],
  "skills": [ { "category": "後端開發", "items": ["Python", "Django"] } ],
  "autobiography": "…",
  "language": "zh-TW"
}
```

**流程雜務**：`is_chore` 新增時自動判斷，規則沿用舊版（符合任一條就算雜務）：
`/\bMR\b/i`、`/merge/i`、`/jira\s*單/i`、`/^(?!開發)(寫|開|填寫|關掉|完成).*單$/`。
使用者手動改過就設 `chore_overridden = true`，之後不再自動判斷。雜務不會進履歷。

## 4. 資料遷移（一次性）

來源：`%APPDATA%\work-log\` 底下的 `work-log.json`（129 天，2026-05-25 到 2026-12-08）和 `tasks.json`（141 筆）。

- 每天的 `done_today` 一行拆成一筆 `entries`，格式 `1. [專案] 主題：細節 (2h)`：
  - 結尾的 `(Nh)` 刪掉
  - 第一個全形冒號「：」前面是主題，後面是細節；沒有冒號就沒有主題，整句當細節
  - 沒有 `[專案]` 的行，專案設為「未分類」
- `plan_tomorrow` 不搬（舊版已經遷移到 `tasks.json`）。
- `tasks.json` 原樣搬進 `tasks`；`done` 的 task 對到當天同內容的 entry，填 `entry_id`。
- **不搬** `estimates.json`（推算工時）。
- 專案清單從紀錄裡出現過的專案建立：IT維運、其他、專案管理、Grok解析、SAFE3、Scrapy爬蟲、SLB、FC、雲端。顏色從 §9 的色塊依序分配。
- 腳本可以重跑：先清掉該使用者的資料，再整批寫入。
- 搬完再請 AI 幫每個主題建議技能標籤（status = `suggested`），使用者在「管理」頁確認。

## 5. 頁面

頂端是毛玻璃導覽列，切換五頁。手機上「今日」頁要能順手輸入，其他頁以桌機為主，手機能看就好。

### 5.1 今日
完整保留舊版功能：
- **今日待辦**：列出今天的 tasks，可以勾完成；勾了就在「今天做了什麼」新增一列
- **今天做了什麼**：一列一筆，欄位是專案（下拉）、主題（依專案自動完成）、細節；可以新增、刪除、排序；沒有工時欄位
- **行事曆**：月曆顯示 tasks，按專案上色；拖曳改日期、按住 Ctrl 拖曳是複製；點日期新增 task，點 task 編輯
- **歷史紀錄**：側欄列出過去每天，點了切換日期
- **未儲存提醒**：有未儲存的內容時切換日期，跳出確認視窗（儲存後切換、直接切換、取消）

### 5.2 報表
- **單月清單**：選月份 → 依專案分組，同主題合併成可以展開的一項，顯示天數、件數、日期範圍
- **月份 × 專案**：表格顯示每月每專案的天數、件數（沒有工時）
- **技能分布**：每個技能出現的天數，以及隨月份的變化
- **主題時間軸**：每個主題從第一天到最後一天的橫條（跟 landing page 上的一樣）

### 5.3 履歷
1. 選目標職位
2. 看到截至目前為止每個月的專案、主題、事項（跟報表的單月清單同一個元件），勾選要用的主題（可以全選）
3. 按「產生」→ 送 AI（見 §6）→ 顯示結果
4. 每一條條列都能點開，看到它是從哪幾筆 entries 來的
5. 可以直接編輯，存成新的一版；可以切換、比較過去的版本
6. 匯出：
   - **104 PDF**：專用的列印頁（一欄式，段落標題照 104：基本資料、學歷、工作經歷、專長、自傳），按鈕呼叫 `window.print()`，由使用者另存成 PDF，再上傳到 104 的「AI 掃描履歷」
   - **逐欄複製**：依 104 欄位分塊，每塊一個複製按鈕
   - **履歷 MD**：只能匯出

### 5.4 個人資料
- 基本資料：姓名、email、電話、求職狀態
- 學歷：多筆（學校、科系、學位、期間）
- 過去的工作經歷：多筆（公司、職稱、期間、工作內容），工作紀錄不涵蓋的工作在這裡手動填
- 目前的工作：公司、職稱、到職日（工作紀錄會寫進這一筆的工作內容）
- 證照、語言能力
- 目標職位：多組（名稱、想強調的重點、語氣、自傳字數）
- 自傳設定：語氣（穩重／活潑）、字數（預設 800）、想強調的重點

### 5.5 管理
- 專案：新增、改名、改顏色、排序、封存、合併
- 主題：改名、合併、搬到別的專案
- 技能字典：正式名稱、別名；確認或拒絕 AI 建議的標籤
- 客戶泛稱對照表
- 資料 MD 匯入／匯出（§7）

## 6. AI

- 所有呼叫都走伺服器端的 Route Handler，瀏覽器拿不到金鑰。
- **送出前先替換客戶名稱**：依 `client_aliases`（enabled）把 entries 裡的客戶名稱換成泛稱，所以 AI 廠商看不到客戶的真實名稱。
- **產生履歷**：輸入 = 目標職位 + 勾選主題底下的 entries（不含雜務，每筆附 id）+ 個人資料。輸出結構化 JSON（§3 的 `content`），每條條列必須附 `source_entry_ids`。
  - 寫法：「動詞 + 做了什麼 + 量化成果」，有數字優先用數字（例如紀錄裡的「ETA ~22 小時 → ~30 分鐘」）
  - 不能寫原始紀錄裡沒有的成果或數字
  - 只挑最有價值的事：整份 5–8 點、每個專案最多 3 點，每點一句（中文 45 字內）；例行工作（測試、打包、文件、通知）不寫；排序和取捨依目標職位（2026-12-10 改，原本是每專案 3–5 點，太冗長）
  - 專長分 2–4 類（例如後端開發、系統與部署）
  - 預設繁體中文，可以切換成英文
- **產生自傳**：依自傳設定和個人資料，預設 800 字，用 104 的格式
- **建議技能標籤**：輸入主題名稱和底下的 entries，輸出技能名稱，先對照技能字典的正式名稱和別名，對不到的標成新技能等使用者確認

## 7. 資料 MD 格式（可以雙向）

匯出與匯入用同一種格式，不會掉資料：

```md
# 工作日誌

## 2026-12-08
1. [專案管理] 週會報告：整理會議記錄
2. [SAFE3] 開 MR  <!-- chore -->

### 待辦
- [x] [專案管理] 週會報告：整理會議記錄
- [ ] [SAFE3] 開發Log轉拋顯示問題
```

- 日期依序排列。`### 待辦` 是當天的 tasks。
- 雜務的判斷結果被手動改過時，用 `<!-- chore -->` 或 `<!-- not-chore -->` 註記。
- 匯入時同一天的資料直接覆蓋；匯入前顯示預覽（會新增、覆蓋幾天）。
- 匯入格式容錯：行尾的 `(Nh)` 會被忽略，所以舊格式的紀錄也能直接匯入。

## 8. 104 對應

104 不接受結構化檔案匯入，唯一的匯入方式是上傳 PDF，由「AI 掃描履歷」辨識欄位。長篇自傳不容易被辨識，所以：
- PDF 一欄式，段落標題用 104 的欄位名稱，工作內容一律條列
- 掃描沒對好的欄位，用「逐欄複製」手動貼

## 9. 設計規範

依據 landing page 定稿（2026-12-09）。

**整體**：極簡、一個區塊只講一件事；最大寬度 1200px；區塊垂直間距 140px；功能區用 Bento grid；**整頁只用淺色背景**，不使用全黑區塊。

**字體**：`'Inter', 'Noto Sans TC', sans-serif`

| 用途 | 大小 | 字重 | 其他 |
|---|---|---|---|
| 主視覺標題 | 88px（手機 48px） | 700 | letter-spacing -0.02em，行高 1.05 |
| 區塊標題 | 64px（手機 36px） | 700 | letter-spacing -0.02em |
| 卡片標題 | 32px | 700 | letter-spacing -0.01em |
| 內文 | 18px | 400 | 行高 1.6 |
| 小字 | 12–14px | 400–600 | |

**顏色**

| Token | 值 | 用途 |
|---|---|---|
| `--bg` | `#FBFBFD` | 主背景 |
| `--bg-alt` | `#F5F5F7` | 交替區塊背景、卡片內的小塊 |
| `--surface` | `#FFFFFF` | 卡片、交替區塊背景 |
| `--text` | `#1F2D3A` | 主文字（墨藍灰，不用純黑） |
| `--text-2` | `#6E6E73` | 次要文字 |
| `--line` | `#E8E8ED` | 邊框、分隔線 |
| `--accent` | `#334155` | **唯一強調色**（深石板灰）：主要按鈕、連結、AI 標籤 |
| `--accent-soft` | `#EEF0F3` | 次要按鈕底色（例如「複製」） |

**柔和色塊**：只用在淺色區的卡片、專案標籤、圖表。每組是「淺底 + 同色系深色」：

| 名稱 | 底色 | 深色 |
|---|---|---|
| 鼠尾草綠 | `#EAF3EE` | `#2F6B4F` |
| 杏桃 | `#FCEFE3` | `#B4602A` |
| 薰衣草 | `#ECEBFA` | `#5A4FCF` |
| 霧藍 | `#E6F1F8` | `#2B6A94` |
| 玫瑰 | `#F8E9EE` | `#A3445F` |

專案顏色依序從這五組分配。

**元件**
- 圓角：卡片 20px，小塊 12–14px，按鈕和標籤一律是膠囊形（`border-radius: 980px`）
- 陰影：幾乎不用，層次靠背景色差
- 主要按鈕：`--accent` 底、白字；次要按鈕：`--accent-soft` 底、`--accent` 字
- 圖示：細線條 SVG（stroke 1.75），放在 48px、圓角 14px 的小方塊裡，顏色用卡片同色系的深色；不用 emoji、不用插畫、不用漸層
- 導覽列：毛玻璃（`rgba(251,251,253,.72)` + `backdrop-filter: saturate(180%) blur(20px)`），固定在頂端

**動效**
- 捲動淡入：上移 20px，0.6s ease-out
- 進場依序淡入，每個間隔約 0.15s
- hover 放大 1.02、按下縮小 0.98
- 數字從 0 跳到目標值、長條由左往右長出、大字從淺灰變成主文字色
- 不加會一直循環的動畫；`prefers-reduced-motion` 時全部關閉

## 10. 實作順序

1. 專案骨架：Next.js、design tokens、導覽列、Google 登入與白名單 → 驗證：只有白名單帳號進得去
2. 資料庫 schema 與 RLS（SQL migration）
3. 遷移腳本 → 驗證：129 天、141 筆 task 都在，抽查幾天和舊版一致
4. 今日頁 → 驗證：舊版的每個操作都能做
5. 管理頁（含資料 MD 匯入／匯出）→ 驗證：匯出再匯入，資料不變
6. 報表頁
7. 個人資料頁
8. 履歷頁（AI、版本、PDF、逐欄複製）
9. Landing page（未登入時看到的首頁）、部署到 Vercel

## 11. 需要使用者準備的東西

- Supabase 專案（取得 URL、anon key、service role key）
- Google Cloud 的 OAuth 用戶端（設定在 Supabase Auth）
- OpenAI API 金鑰，以及要用的模型名稱
- Vercel 帳號（部署時再用）
