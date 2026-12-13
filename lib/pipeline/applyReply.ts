import type { Label, ReviewItem } from "@/lib/types";

// Client-safe half of the client-reply step (no rules engine), used by the browser reducer.

/** A checked answer: its quote is exact text from the reply. */
export interface ReplyAnswer {
  itemId: string;
  label: Extract<Label, "confirmed" | "unclear">;
  quote: string;
  reason: string | null;
  vagueTerms: string[];
}

/** Apply checked answers to the review items (the caller then reruns gaps → brief → questions). */
export function applyReply(items: ReviewItem[], answers: ReplyAnswer[]): ReviewItem[] {
  const byId = new Map(answers.map((a) => [a.itemId, a]));
  return items.map((i) => {
    const a = byId.get(i.id);
    if (!a) return i;
    return {
      ...i,
      label: a.label,
      // A confirmed point reads as the client's answer; an unclear one keeps its statement.
      statement: a.label === "confirmed" ? a.quote.slice(0, 140) : i.statement,
      reason: a.label === "unclear" ? a.reason : i.reason,
      vagueTerms: a.vagueTerms,
      reply: { quote: a.quote },
    };
  });
}
