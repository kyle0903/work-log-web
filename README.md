# 履歷日誌（work-log-web）

每天寫下做了什麼，需要時整理成 104 能用的履歷。規格見 [SPEC.md](SPEC.md)。

## 開發

```bash
npm run dev      # http://localhost:3000
npm test         # 單元測試（Node 內建 test runner）
npm run lint
npm run build
```

環境變數照 [.env.example](.env.example) 建一份 `.env.local`。

## AI agent 怎麼讀取資料

給雲端 AI agent（例如排程任務）用的唯讀網址。agent 不用登入，也不用自訂 header，只要用 GET 讀網址。網址裡的 token 就是密碼，請當成密碼保管。

| 網址 | 內容 |
|---|---|
| `https://<網域>/api/export/<EXPORT_TOKEN>` | 未完成待辦（過期、今天、未來 7 天）和工作紀錄，預設 JSON |
| `https://<網域>/api/export/<EXPORT_TOKEN>?format=md` | 同上，Markdown，適合直接給 LLM 讀 |
| `https://<網域>/api/export/<EXPORT_TOKEN>/resume` | 主履歷（最新一版 AI 履歷），Markdown，不含電話、地址、Email |
| `https://<網域>/api/export/<EXPORT_TOKEN>/preferences` | 求職條件和目標職位，Markdown，內容來自「個人資料」頁 |

**參數**（只有第一個網址有）

- `since`、`until`：`YYYY-MM-DD`，篩選工作紀錄的日期。預設是到今天為止的最近 30 天，一次最多 366 天。「今天」以台灣時間計算。
- `format`：`json`（預設）或 `md`。

以「結論：」開頭的紀錄是一件事告一段落時寫的結論。

例如：`https://<網域>/api/export/<EXPORT_TOKEN>?format=md&since=2026-12-01`

**安全**

- token 錯誤時，回應跟任何不存在的網址一樣（沒登入就轉到登入頁），看不出這個端點存在。
- 客戶名稱會依「管理 → 客戶泛稱」換成泛稱，內網 IP 換成「某 IP」。
- 回應帶 `Cache-Control: no-store` 和 `X-Robots-Tag: noindex`。
- token 會出現在網址裡，所以也會出現在 Vercel 的 request log。外洩時重新產生 `EXPORT_TOKEN` 並重新部署，舊網址就失效。

**給 agent 的指示範例**

> 每天早上 8 點讀 `https://<網域>/api/export/<EXPORT_TOKEN>?format=md`，告訴我今天要做什麼、有哪些過期沒做完，以及昨天完成了什麼。

**本機測試**

```bash
# .env.local 要有 EXPORT_TOKEN、EXPORT_USER_ID、SUPABASE_SERVICE_ROLE_KEY
curl -i "http://localhost:3000/api/export/<EXPORT_TOKEN>?format=md"
curl -i "http://localhost:3000/api/export/<EXPORT_TOKEN>/resume"
curl -i "http://localhost:3000/api/export/wrong-token"   # 307，轉到 /login
```
