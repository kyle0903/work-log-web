# 履歷日誌（work-log-web）規格

把桌面版「下班打卡」（`d:\Kyle\projects\work-log`，Electron）改寫成網頁版，並加上「工作紀錄 → AI 履歷」的轉換功能。
設計稿：[design/landing.dc.html](design/landing.dc.html)，線上版 https://claude.ai/artifact/5RgEL7caLyx1bz2gX99jgZ

決策日期：2026-12-09。2026-12-12 改版：拿掉主題和雜務，改用「結論」（見 §3.1）；新增 AI agent 唯讀匯出（§12）；履歷改成 104 的結構（§5.3、§8）。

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
| `skills` | id, name, aliases text[] | 技能字典。`name` 是正式寫法（盡量照 104 技能清單），`aliases` 是別名。AI 產生履歷時照這裡的寫法寫技能名稱 |
| `entries` | id, date, position, project_id, detail | 每天的一行紀錄：專案 + 一行文字。以「結論：」開頭的是結論（§3.1） |
| `tasks` | id, date, project_id, content, done, entry_id? | 行事曆待辦。勾完成時會在當天新增一筆 entry，並記下 `entry_id` |
| `client_aliases` | id, name, alias, enabled | 客戶名稱 → 泛稱，例如「第一金」→「金融業客戶」。預設 `enabled = true` |
| `profile` | 一人一列：basic, current_job, educations, past_jobs, certificates, languages, job_preferences, side_projects, autobiography_settings（都是 jsonb） | 個人資料頁的內容，欄位照 104 履歷（§5.4） |
| `target_roles` | id, name, focus, tone, length | 目標職位，可以有多組，例如「後端工程師」「SRE」 |
| `resume_versions` | id, target_role_id, created_at, source_topic_ids uuid[], content jsonb, note | 每次 AI 產生的結果都存成一版，可以編輯。`source_topic_ids` 存的是**這版用到的結論 entry id**，欄位名稱是舊的 |

`resume_versions.content` 的結構：

```json
{
  "summary": "擁有 3 年 Python 後端開發經驗，擅長…",
  "highlights": ["重構排程匯出流程，吞吐量提升約 48 倍…"],
  "work": [ { "title": "匯出效能優化", "text": "…", "source_entry_ids": ["…"] } ],
  "tags": ["Python", "Django", "Kafka"],
  "skills": [ { "category": "後端開發", "items": ["Python（Django、FastAPI）：RESTful API 設計"] } ],
  "autobiography": "【關於我】…",
  "language": "zh-TW"
}
```

`work` 依能力面向分點（不是依專案），每點的 `source_entry_ids` 指回結論 entry。

### 3.1 結論

一筆紀錄就是「專案 + 一行文字」，沒有主題、沒有雜務判斷。

- 一件事告一段落時，寫一行以「結論：」開頭的紀錄（半形冒號也算），內容是做了什麼、怎麼做、成果是什麼。
- **履歷 AI 只讀結論**，其他紀錄不會送出。
- 判斷與加減前綴集中在 `src/lib/entry-text.ts`（`isConclusion`、`conclusionText`、`toggleConclusion`）。

**舊資料（2026-12-12 已轉換）**：舊紀錄的主題名稱併進文字，變成「主題：細節」；另依紀錄補寫了 28 筆結論。`entries.topic_id`、`is_chore`、`chore_overridden` 和 `topics`、`topic_skills` 兩張表目前還在但已經不讀，確認程式正常後執行 `supabase/migrations/0005_drop_topics.sql` 刪除（不可逆）。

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

當時的遷移有拆主題和判斷雜務，2026-12-12 改版後主題已併回文字（§3.1）。

## 5. 頁面

頂端是毛玻璃導覽列，切換五頁。手機上「今日」頁要能順手輸入，其他頁以桌機為主，手機能看就好。

### 5.1 今日
完整保留舊版功能：
- **今日待辦**：列出今天的 tasks，可以勾完成；勾了就在「今天做了什麼」新增一列
- **今天做了什麼**：一列一筆，欄位是專案（下拉）和一行內容；可以新增、刪除、排序；沒有工時欄位。每列有「結論」按鈕，切換「結論：」前綴（§3.1）
- **行事曆**：月曆顯示 tasks，按專案上色；拖曳改日期、按住 Ctrl 拖曳是複製；點日期新增 task，點 task 編輯
- **歷史紀錄**：側欄列出過去每天，點了切換日期
- **未儲存提醒**：有未儲存的內容時切換日期，跳出確認視窗（儲存後切換、直接切換、取消）

### 5.2 報表
- **單月清單**：選月份 → 依專案分組，列出當月紀錄
- **月份 × 專案**：表格顯示每月每專案的天數或件數（沒有工時）
- **專案時間軸**：每個專案從第一天到最後一天的橫條

### 5.3 履歷
1. 選目標職位
2. 選結論：列出所有結論，依專案分組，可以搜尋、勾選（可以全選）
3. 選語言（繁中／英文），按「產生」→ 送 AI（見 §6）→ 顯示結果
4. 工作內容的每一點都能點開，看到它是從哪幾筆結論來的
5. 可以直接編輯，存成新的一版；可以切換、比較過去的版本
6. 匯出：
   - **104 PDF**：專用的列印頁 `/resume/print?v=<版本 id>`（一欄式，段落照 104，見 §8），按鈕呼叫 `window.print()`，由使用者另存成 PDF，再上傳到 104 的「AI 掃描履歷」
   - **逐欄複製**：依 104 欄位分塊，每塊一個複製按鈕
   - **履歷 MD**：只能匯出

### 5.4 個人資料
欄位照 104 履歷，列印頁才能一對一對上。
- 基本資料：姓名、英文名、email、電話、地址、聯絡時間、求職狀態、性別、年齡、兵役、駕照、交通工具
- 求職條件：工作性質、班別、可上班日、希望待遇、地點、遠端、希望職稱、職類、希望的工作內容；另有 104 沒有、只給 agent 比對職缺用的團隊類型、公司類型、不考慮的條件（§12 `/preferences`）
- 目前的工作：公司、職稱、產業、職類、地點、公司簡介、到職日（結論會寫成這份工作的工作內容）
- 過去的工作經歷：多筆（同上，加期間、工作內容、技能標籤），工作紀錄不涵蓋的工作在這裡手動填
- 學歷：多筆（學校、科系、學位、期間）
- 證照、語文能力（聽說讀寫）
- 專案成就：Side Project 或工作以外的作品（名稱、期間、網址、說明）
- 目標職位：多組（名稱、想強調的重點、語氣、自傳字數）
- 自傳設定：語氣（穩重／活潑）、字數（預設 800）、想強調的重點

### 5.5 管理
- 專案：新增、改名、改顏色、排序、封存、合併
- 技能字典：正式名稱、別名
- 客戶泛稱對照表
- 資料 MD 匯入／匯出（§7）
- 登入帳號：連結的 Google 帳號

## 6. AI

- 所有呼叫都走伺服器端的 Route Handler，瀏覽器拿不到金鑰。
- **送出前先替換客戶名稱**：依 `client_aliases`（enabled）把 entries 裡的客戶名稱換成泛稱，所以 AI 廠商看不到客戶的真實名稱。姓名和聯絡資料不送。
- **產生履歷**（`POST /api/resume`，body：`roleId`、`entryIds`、`language`）：一次呼叫產生 §3 的整份 `content`，輸出用 JSON schema 限定格式。
  - 輸入：目標職位 + 勾選的結論（去掉「結論：」前綴，依專案分組，id 換成短的 `e1`、`e2`）+ 個人資料（工作經歷、學歷、證照、語文、專案成就、希望職稱）+ 技能字典。勾選裡不是結論的紀錄會被濾掉
  - 共同規則：不能寫輸入裡沒有的成果、數字或技術；有數字優先用數字；例行工作（測試、打包、文件、通知、開會）不寫；取捨和排序依目標職位
  - `summary`：一句話，60 字內；年資只算工作經歷期間
  - `highlights`：2–4 點實務亮點，每點要有明確成果，40 字內，不夠就少寫，不湊數
  - `work`：依能力面向分 3–5 點，標題 4–8 字，內容 80 字內，可以合併不同專案；每點至少附一個來源結論，沒有有效來源的點會被丟掉
  - `tags`：4–6 個現職技術，第一個是主要程式語言
  - `skills`：2–4 類，每行「技能（細項）：用途」
  - `autobiography`：依目標職位（沒選就用自傳設定）的語氣和字數，用【關於我】【現職】【前一份工作】【求學期間】【未來方向】分段，沒資料的段落略過
  - 預設繁體中文，可以切換成英文
- 指示全文在 `src/lib/ai.ts` 的 `resumeInstructions`，以程式碼為準。

## 7. 資料 MD 格式（可以雙向）

匯出與匯入用同一種格式，不會掉資料：

```md
# 工作日誌

## 2026-12-08
1. [專案管理] 週會報告：整理會議記錄
2. [SAFE3] 結論：匯出速度提升 48 倍

### 待辦
- [x] [專案管理] 週會報告：整理會議記錄
- [ ] [SAFE3] 開發Log轉拋顯示問題
```

- 日期依序排列。`### 待辦` 是當天的 tasks。
- 結論就是一般紀錄，文字以「結論：」開頭。舊版匯出的 `<!-- chore -->`、`<!-- not-chore -->` 註記，匯入時會忽略。
- 匯入時同一天的資料直接覆蓋；匯入前顯示預覽（會新增、覆蓋幾天）。
- 匯入格式容錯：行尾的 `(Nh)` 會被忽略，所以舊格式的紀錄也能直接匯入。

## 8. 104 對應

104 不接受結構化檔案匯入，唯一的匯入方式是上傳 PDF，由「AI 掃描履歷」辨識欄位。長篇自傳不容易被辨識，所以：
- PDF 一欄式，段落標題用 104 的欄位名稱，工作內容一律條列
- 掃描沒對好的欄位，用「逐欄複製」手動貼

列印頁（`src/components/ResumePaper.tsx`）的段落順序：

1. 個人資料（姓名、聯絡方式、一句話簡介、實務亮點）
2. 求職條件
3. 工作經驗：現職（工作內容 = `work`，下方是 `tags`）、過去的工作；標題旁顯示總年資
4. 專長（`skills`）
5. 專案成就（有填才顯示）
6. 自傳
7. 學歷、語文能力、資格認證（有填才顯示）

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
10. AI agent 唯讀匯出（§12）→ 驗證：token 正確回資料、錯誤 307 到 /login
11. 改成結論模型（§3.1）→ 驗證：資料 MD 匯出再匯入不變；確認後執行 0005 migration

## 11. 需要使用者準備的東西

- Supabase 專案（取得 URL、anon key、service role key）
- Google Cloud 的 OAuth 用戶端（設定在 Supabase Auth）
- OpenAI API 金鑰，以及要用的模型名稱
- Vercel 帳號（部署時再用）。部署時：
  - 設定 `.env.example` 裡的所有環境變數；`SUPABASE_SERVICE_ROLE_KEY` 只放伺服器端，正式環境另外產生一組 `EXPORT_TOKEN`
  - 把正式網址加到 Supabase 的 URL Configuration 和 Google OAuth 的重新導向網址
  - Deployment Protection 不能擋正式網域，否則 agent 讀不到匯出網址

## 12. AI agent 唯讀匯出

給雲端 AI agent（例如排程任務）讀資料用，不用登入，網址裡的 token 就是密碼。網址、參數和範例見 [README](README.md)「AI agent 怎麼讀取資料」。

| 路徑 | 內容 |
|---|---|
| `GET /api/export/<token>` | 未完成待辦（過期最多 50 筆、今天、未來 7 天）和工作紀錄。`since`、`until` 篩日期（預設最近 30 天，最多 366 天）；`format=json`（預設）或 `md` |
| `GET /api/export/<token>/resume` | 最新一版履歷，Markdown，不含電話、地址、email |
| `GET /api/export/<token>/preferences` | 求職條件和目標職位，Markdown，沒填的欄位寫「（未填）」 |

- **讀誰的資料**：用 service role（`src/lib/supabase/admin.ts`）讀，以 `EXPORT_USER_ID` 篩選。
- **token**：`EXPORT_TOKEN`，至少 32 字元，沒設或太短就停用；用 hash 後的定長比較，避免時間差洩漏。`src/proxy.ts` 只放行 token 正確的請求。
- **token 錯誤**：跟任何不存在的網址一樣處理（沒登入就 307 到 /login），看不出端點存在。
- **「今天」**：台灣時間（Asia/Taipei），不管伺服器在哪個時區。
- **遮蔽**：客戶名稱依 `client_aliases` 換成泛稱，私有網段或含三位數段的 IPv4 換成「某 IP」，版本號（例如 5.3.0.2）不換。
- 回應帶 `Cache-Control: no-store`、`X-Robots-Tag: noindex`。
- 邏輯在 `src/lib/export.ts`（不 import Next 或 Supabase，可以直接用 `npm test` 測），route 只負責讀資料庫。
- **之後再做（phase 2）**：紀錄加上狀態、阻礙、成果、技能、是否機密等欄位。需要改 schema，動工前先確認。
