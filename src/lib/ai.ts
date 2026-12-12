// Every AI call goes through this file (SPEC §2, §6), so changing vendors only
// touches it. Server only: the key never reaches the browser.
import "server-only";
import OpenAI from "openai";
import type { ResumeLanguage } from "@/lib/types";

/** What the model sees. Client names are already replaced with aliases; no name or contact details. */
export interface ResumeRequest {
  language: ResumeLanguage;
  today: string;
  targetRole: { name: string; focus: string } | null;
  autobiography: { tone: string; length: number; focus: string };
  profile: {
    currentJob: { company: string; title: string; start: string; industry: string; intro: string };
    pastJobs: { company: string; title: string; start: string; end: string; intro: string; description: string }[];
    educations: unknown[];
    certificates: string[];
    languages: unknown[];
    sideProjects: { name: string; start: string; end: string; description: string }[];
    wanted: { titles: string; description: string };
  };
  skillDictionary: string[];
  /** The current job's conclusions, grouped by project; ids are short ("e12"). */
  records: { project: string; conclusions: { id: string; date: string; text: string }[] }[];
}

export interface ResumeReply {
  summary: string;
  highlights: string[];
  work: { title: string; text: string; source_entry_ids: string[] }[];
  tags: string[];
  skills: { category: string; items: string[] }[];
  autobiography: string;
}

const strictObject = (properties: Record<string, unknown>) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false,
});
const strings = { type: "array", items: { type: "string" } };

const RESUME_SCHEMA = strictObject({
  summary: { type: "string" },
  highlights: strings,
  work: {
    type: "array",
    items: strictObject({ title: { type: "string" }, text: { type: "string" }, source_entry_ids: strings }),
  },
  tags: strings,
  skills: { type: "array", items: strictObject({ category: { type: "string" }, items: strings }) },
  autobiography: { type: "string" },
});

function resumeInstructions(req: ResumeRequest) {
  const lang = req.language === "en"
    ? "全部用英文寫（公司、專案名稱照原樣）。"
    : "全部用繁體中文（台灣用語）寫。";
  return `你是履歷撰寫助手。輸入是一位工程師現職的工作結論（records，依專案分組；每筆是一件事告一段落時寫下的做法與成果）和個人資料（profile），請產生 104 人力銀行的履歷內容。${lang}
履歷是給招募者幾秒內掃過的，只挑最有價值的事，不是工作紀錄的摘要。

## 共同規則
- 不能寫輸入裡沒有的成果、數字、技術、規模或經歷。寧可寫得樸素，也不要推測。
- 有數字就用數字（例如「ETA ~22 小時 → ~30 分鐘」「28.8 → ~1,400 docs/s」）。
- 例行工作不寫：一般測試、打包、填文件、寫信通知、開會、熟悉環境。
- 紀錄裡的客戶已經換成泛稱（例如「金融業客戶」），照泛稱寫。
- 依目標職位決定取捨和排序，跟職位最相關的放前面。

## summary：一句話簡介
- 60 字內，例如「擁有 3 年 Python 後端開發經驗，擅長 API 設計、大量資料處理與效能優化」。
- 年資只算工作經歷（currentJob、pastJobs 的期間，今天是 ${req.today}），無條件捨去到整數年。

## highlights：實務亮點
- 2–4 點，從所有工作挑最有說服力的成果：現職看 records，過去的工作看 pastJobs 的 description。
- 每點都要有明確的成果（數字、時間縮短、取代舊系統、帶來營收這類），只說「開發了某功能」的不算。符合的不到 3 點就寫 2 點，不要湊數。
- 每點一句，40 字內，例如「重構排程匯出流程，吞吐量提升約 48 倍，大型匯出由約 22 小時縮短至約 30 分鐘」。

## work：現職的工作內容
- 依能力面向分 3–5 點，不是依專案分。title 是 4–8 字的面向名稱（例如「匯出效能優化」「系統架構設計」「產品功能開發」「資料管線與部署」），text 是 1–2 句、80 字內的具體內容。
- 一點可以合併不同專案的紀錄。動詞開頭，說清楚做了什麼、用什麼技術、成果是什麼。
- source_entry_ids：列出這一點依據的所有紀錄 id（例如 "e12"），至少一個，只能用 records 裡出現的 id。

## tags：現職的技術標籤
- 4–6 個現職實際用到的主要技術，不加 #，例如 Python、Django、Kafka。
- 第一個一定是現職的主要程式語言。紀錄裡沒直接寫語言時，從框架推得出來的就寫（例如用 Django 就是 Python）。

## skills：專長
- 分成 2–4 類，category 是簡短的分類名稱（例如「後端開發」「資料處理與架構」「部署與工具」），每類 1–3 行。
- 每行的格式是「技能（細項）：用途」，例如「Python（Django、FastAPI、Flask）：RESTful API 設計、業務邏輯與資料流處理」。
- 技能和細項必須是具體的技術名稱（程式語言、框架、資料庫、中介軟體、工具），不要寫「資料查詢」「訊息處理」這類概念。同一個語言的框架合在同一行。
- 用途是簡短的名詞片語，用頓號分隔，結尾不加句號。
- 技能可以來自 records、pastJobs、sideProjects，只寫裡面確實出現過的。skillDictionary 有內容時，技能名稱照它的寫法。

## autobiography：自傳
- 約 ${req.autobiography.length} 字，語氣${req.autobiography.tone}，第一人稱，不要寫姓名。
- 用【段落標題】分段，段落之間空一行，依序：【關於我】【現職：職稱（公司簡稱）】【前一份工作：職稱（公司簡稱）】【求學期間】【未來方向】。沒有資料的段落就略過。
- 現職段落挑一件最有代表性的事，用「遇到什麼問題 → 怎麼查 → 怎麼解決 → 成果」講清楚。
- 未來方向參考 wanted（希望職稱、希望的工作內容）。
- 想強調的重點：${req.autobiography.focus || "（無）"}
- 只用輸入裡有的事實，不要編造家庭背景、個性或經歷。`;
}

export async function generateResume(req: ResumeRequest): Promise<ResumeReply> {
  const model = process.env.OPENAI_MODEL;
  if (!model) throw new Error("沒有設定 OPENAI_MODEL");
  const client = new OpenAI();
  const res = await client.responses.create({
    model,
    instructions: resumeInstructions(req),
    input: JSON.stringify({
      targetRole: req.targetRole,
      profile: req.profile,
      skillDictionary: req.skillDictionary,
      records: req.records,
    }),
    text: { format: { type: "json_schema", name: "resume", schema: RESUME_SCHEMA, strict: true } },
  });
  if (res.status !== "completed") throw new Error(`AI 沒有完成回覆（${res.status}）`);
  return JSON.parse(res.output_text) as ResumeReply;
}
