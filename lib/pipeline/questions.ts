import { DECISIONS } from "@/lib/data/decisions";
import { QUESTION_TEMPLATES, fallbackTemplate } from "@/lib/data/questionTemplates";
import { CATEGORIES, type Priority, type Question, type ReviewItem } from "@/lib/types";

export type Tone = "friendly" | "formal";
export const MAX_QUESTIONS = 7;
const PRIORITY_ORDER: Priority[] = ["blocking", "quality", "nice"];
const MAX_QUOTE_IN_QUESTION = 60;

const decision = (key: string) => DECISIONS.find((d) => d.key === key);

/** The client's words to put in a question: the quote, or the vague term if the quote is long. */
function shortQuote(item: ReviewItem): string {
  const q = item.quote ?? "";
  if (q.length <= MAX_QUOTE_IN_QUESTION) return q;
  return item.vagueTerms[0] ?? `${q.slice(0, MAX_QUOTE_IN_QUESTION - 1)}…`;
}

export function questionText(item: ReviewItem, tone: Tone): string {
  const vague = item.label === "unclear" && item.quote && item.questionKey;
  if (vague && QUESTION_TEMPLATES[item.questionKey!]) {
    return QUESTION_TEMPLATES[item.questionKey!][tone].replace("{quote}", shortQuote(item));
  }
  const t = QUESTION_TEMPLATES[item.decisionKey];
  if (t) return t[tone];
  const d = decision(item.decisionKey);
  if (d) return fallbackTemplate(d.label)[tone];
  const what = item.statement.replace(/[.?!]+$/, "");
  return tone === "formal"
    ? `Could you please tell me more about: ${what}?`
    : `Could you tell me more about: ${what}?`;
}

/**
 * Spec §7.7: one question per open (unclear/missing, not dismissed) item, deduped by decision
 * (except "other"), ranked blocking → quality → nice, then category, then position; top 7.
 * Questions the user edited or added are kept first, in their order; generated ones fill the rest.
 */
export function buildQuestions(
  items: ReviewItem[],
  tone: Tone,
  { previous = [], hiddenItemIds = [] }: { previous?: Question[]; hiddenItemIds?: string[] } = {},
): Question[] {
  const kept = previous.filter((q) => q.editedByUser);
  const skip = new Set([...hiddenItemIds, ...kept.map((q) => q.itemId)]);
  const rank = (i: ReviewItem) =>
    PRIORITY_ORDER.indexOf(decision(i.decisionKey)?.priority ?? "quality");

  const open = items
    .filter((i) => !i.dismissed && i.label !== "confirmed" && !skip.has(i.id))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
        (a.span?.start ?? Infinity) - (b.span?.start ?? Infinity),
    );

  const seen = new Set(kept.map((q) => q.decisionKey).filter((k) => k !== "other"));
  const generated: Question[] = [];
  for (const i of open) {
    if (i.decisionKey !== "other") {
      if (seen.has(i.decisionKey)) continue;
      seen.add(i.decisionKey);
    }
    generated.push({
      id: `q-${i.id}`,
      itemId: i.id,
      decisionKey: i.decisionKey,
      priority: decision(i.decisionKey)?.priority ?? "quality",
      text: questionText(i, tone),
      editedByUser: false,
    });
  }
  return [...kept, ...generated.slice(0, Math.max(0, MAX_QUESTIONS - kept.length))];
}
