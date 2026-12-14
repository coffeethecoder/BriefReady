import { LEXICON } from "@/lib/data/lexicon";
import type { ReviewItem } from "@/lib/types";
import type { ReplyAnswer } from "./applyReply";
import { normalise, splitSentences, toSpan } from "./prepare";
import { runRules } from "./rules";

/**
 * Client-reply step (Round 3, improvement 3). The client answers the questions; points the reply
 * answers move to Confirmed, each quoting the reply (hard rule 1: no quote, no claim). A quote
 * containing a vague term stays Unclear (hard rule 3). Pure: runs on the server, tested in isolation.
 */

/** "This reply text answers that open point" — from the numbered-line matcher, rules or the model. */
export interface ReplyProposal {
  itemId: string;
  quote: string;
}

/** The minimum the server needs about each open point. */
export interface OpenPoint {
  id: string;
  decisionKey: string;
}

const MAX_QUOTE = 200;
const VAGUE_KINDS = new Set(LEXICON.map((e) => e.kind as string));

/** Points a reply can still settle: not dismissed and not already confirmed. */
export const openPoints = (items: ReviewItem[]) =>
  items.filter((i) => !i.dismissed && i.label !== "confirmed");

/**
 * Numbered answers ("1. ₹30,000 fixed", "2) Yes", "Q3: by 20 Jan") map to the questions in the
 * order they were copied out. `questionItemIds` is that order.
 */
export function numberedProposals(reply: string, questionItemIds: string[]): ReplyProposal[] {
  const out: ReplyProposal[] = [];
  for (const line of reply.split("\n")) {
    const m = line.match(/^\s*(?:q\s*)?(\d{1,2})\s*[.):-]\s*(\S.*?)\s*$/i);
    if (!m) continue;
    // Answers written on one line ("1. ₹30,000 fixed. 2. By 20 Jan") are split at the next
    // number in sequence only, so "day 5." inside an answer is not taken for answer 5.
    let [n, rest] = [Number(m[1]), m[2]];
    for (;;) {
      const next = rest.match(new RegExp(String.raw`\s(?:q\s*)?${n + 1}\s*[.):-]\s+(?=\S)`, "i"));
      const quote = (next ? rest.slice(0, next.index) : rest).trim();
      const itemId = questionItemIds[n - 1];
      if (itemId && quote) out.push({ itemId, quote });
      if (!next) break;
      rest = rest.slice(next.index! + next[0].length);
      n++;
    }
  }
  return out;
}

/**
 * The rules engine on the reply: an amount, date, count or vague term in a sentence answers the
 * open point with the same decision. The whole sentence is the quote.
 */
export function ruleProposals(reply: string, open: OpenPoint[], now?: Date): ReplyProposal[] {
  const sentences = splitSentences(reply);
  const out: ReplyProposal[] = [];
  for (const hit of runRules(reply, now)) {
    if (hit.decisionKey === "other") continue; // too generic to say which point it answers
    const point = open.find((p) => p.decisionKey === hit.decisionKey);
    const s = sentences.find((x) => x.start <= hit.span.start && hit.span.end <= x.end);
    if (point && s) out.push({ itemId: point.id, quote: reply.slice(s.start, s.end) });
  }
  return out;
}

/**
 * Keep only proposals for open points whose quote is really in the reply (after the same
 * normalisation as the main verifier). The first proposal per point wins, so pass the most
 * reliable matcher first. Vague terms inside the quote keep the point Unclear.
 */
export function verifyReply(
  reply: string,
  open: OpenPoint[],
  proposals: ReplyProposal[],
  now?: Date,
): ReplyAnswer[] {
  const ids = new Set(open.map((p) => p.id));
  const n = normalise(reply);
  const vagueHits = runRules(reply, now).filter((h) => VAGUE_KINDS.has(h.kind));
  const answers = new Map<string, ReplyAnswer>();
  for (const p of proposals) {
    if (!ids.has(p.itemId) || answers.has(p.itemId)) continue;
    const q = normalise(p.quote.trim()).text;
    if (!q || q.length > MAX_QUOTE) continue;
    const at = n.text.indexOf(q);
    if (at < 0) continue; // not in the reply: no citation, no claim
    const span = toSpan(n, at, at + q.length);
    const vague = vagueHits.filter((h) => span.start <= h.span.start && h.span.end <= span.end);
    answers.set(p.itemId, {
      itemId: p.itemId,
      label: vague.length ? "unclear" : "confirmed",
      quote: reply.slice(span.start, span.end),
      reason: vague[0] ? `The reply is still vague: ${vague[0].reason}` : null,
      vagueTerms: vague.map((h) => h.term),
    });
  }
  return [...answers.values()];
}
