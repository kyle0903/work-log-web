// A record is one line of free text under a project. A line that starts with
// 「結論：」 closes off a piece of work; only these go to the résumé.

const CONCLUSION = /^結論\s*[：:]\s*/;

export const isConclusion = (text: string) => CONCLUSION.test(text.trim());

/** The conclusion without its 「結論：」 prefix. */
export const conclusionText = (text: string) => text.trim().replace(CONCLUSION, "");

/** Adds or removes the 「結論：」 prefix. */
export const toggleConclusion = (text: string) =>
  isConclusion(text) ? conclusionText(text) : `結論：${text.trim()}`;

/** One line, as it is stored. */
export const oneLine = (text: string) => text.trim().replace(/\s*\n\s*/g, " ");
