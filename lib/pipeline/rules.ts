import * as chrono from "chrono-node";
import { DECISIONS } from "@/lib/data/decisions";
import { LEXICON, type VagueKind } from "@/lib/data/lexicon";
import type { Category, Span } from "@/lib/types";
import { normalise, toSpan } from "./prepare";

export type RuleKind = VagueKind | "reference_product" | "money" | "count" | "date" | "festival";

export interface RuleHit {
  kind: RuleKind;
  term: string; // lexicon term for vague hits, else the matched text
  span: Span; // in displayText
  category: Category;
  label: "confirmed" | "unclear";
  reason: string | null;
  decisionKey: string;
  questionKey?: string; // template key for unclear hits
}

const KIND_DECISION: Partial<Record<VagueKind, string>> = {
  time: "deadline_date",
  "time-relative": "deadline_date",
  style: "style_reference",
  budget: "budget",
};

const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}_]/u.test(c);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** True if one of the next 3 words after `end` contains a digit. */
function numberFollows(text: string, end: number): boolean {
  return text
    .slice(end)
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .some((w) => /\d/.test(w));
}

const APPROX = /\b(around|approx|approximately|roughly|about|under|max|upto|up to)\b|~/i;

/** True if one of the 3 words before `start` is an approximation word. */
function approxBefore(text: string, start: number): boolean {
  const words = text.slice(0, start).trim().split(/\s+/).slice(-3).join(" ");
  return APPROX.test(words);
}

/** Spec §7.2.1: lexicon terms, word boundaries, longest match wins on overlap. */
function vagueHits(text: string): RuleHit[] {
  const n = normalise(text);
  const found: { start: number; end: number; entry: (typeof LEXICON)[number] }[] = [];
  for (const entry of LEXICON) {
    const re = new RegExp(escape(entry.term), "g");
    for (const m of n.text.matchAll(re)) {
      const start = m.index;
      const end = start + m[0].length;
      if (isWordChar(entry.term[0]) && isWordChar(n.text[start - 1])) continue;
      if (isWordChar(entry.term.at(-1)) && isWordChar(n.text[end])) continue;
      if (entry.nearNumberOnly && !numberFollows(n.text, end)) continue;
      found.push({ start, end, entry });
    }
  }
  found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const kept: typeof found = [];
  for (const f of found) {
    if (!kept.some((k) => f.start < k.end && k.start < f.end)) kept.push(f);
  }
  return kept.map(({ start, end, entry }) => ({
    kind: entry.kind,
    term: entry.term,
    span: toSpan(n, start, end),
    category: entry.category,
    label: "unclear",
    reason: entry.reason,
    decisionKey: KIND_DECISION[entry.kind] ?? "other",
    questionKey: entry.questionKey,
  }));
}

function referenceHits(text: string): RuleHit[] {
  return [
    ...text.matchAll(/\blike\s+(?:an?\s+)?(?:[A-Z][\w.]+|https?:\/\/[^\s,]+|www\.[^\s,]+)/g),
  ].map((m) => ({
    kind: "reference_product",
    term: m[0],
    span: { start: m.index, end: m.index + m[0].length },
    category: "features",
    label: "unclear",
    reason: "Refers to another product; which of its features are needed?",
    decisionKey: "core_features",
    questionKey: "reference_product",
  }));
}

// Spec §7.2.3, extended for India in Round 3: currency before ("₹", "Rs.") or after ("rupees",
// "/-"); Indian units (lakh, L, crore, hazaar) imply rupees, "k"/"thousand" don't; a range
// ("2-3 lakh") is not a fixed amount. \b before rs/inr/usd/eur, so "hours 5" is not "rs 5".
const NUM = String.raw`\d(?:[\d,]*\d)?(?:\.\d+)?`;
const MONEY = new RegExp(
  String.raw`(?:(?<pre>₹|\brs\.?|\binr\b|\$|\busd\b|€|\beur\b|£)\s?)?\b(?<range>${NUM}\s?(?:k|lakhs?|l)?\s?(?:-|–|to)\s?(?:₹|rs\.?\s?)?)?${NUM}` +
    String.raw`(?:\s?(?<unit>(?:k|thousand|lakhs?|lacs?|l|crores?|cr|hazaar|hazar|hajar)\b|हज़ार|हजार|लाख|करोड़))?` +
    String.raw`(?<post>\s?(?:rupees?|rupaye|rs\b\.?|inr\b|\/-|रुपये|रुपए))?`,
  "gi",
);
// "4 lakh tak", "40k max", "50k or so": a limit or estimate, not a fixed amount.
const UPPER_LIMIT = /^\s?(?:tak|max|maximum|or so|or less|approx|ish)\b/i;
const INR_UNIT = /^(lakhs?|lacs?|l|crores?|cr|hazaar|hazar|hajar|हज़ार|हजार|लाख|करोड़)$/i;

function moneyHits(text: string): RuleHit[] {
  const hits: RuleHit[] = [];
  for (const m of text.matchAll(MONEY)) {
    const { pre, range, unit, post } = m.groups ?? {};
    if (!pre && !unit && !post) continue; // a bare number isn't money
    const currency = !!(pre || post || (unit && INR_UNIT.test(unit)));
    const reasons = [
      (approxBefore(text, m.index) || UPPER_LIMIT.test(text.slice(m.index + m[0].length))) &&
        "Approximate amount.",
      range && "A range, not a fixed amount.",
      !currency && "Currency not stated.",
    ].filter(Boolean);
    hits.push({
      kind: "money",
      term: m[0],
      span: { start: m.index, end: m.index + m[0].length },
      category: "budget",
      label: reasons.length ? "unclear" : "confirmed",
      reason: reasons.join(" ") || null,
      decisionKey: "budget",
      questionKey: reasons.length ? "vague:budget" : undefined,
    });
  }
  return hits;
}

const COUNT =
  /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(pages?|screens?|options?|concepts?|revisions?|rounds?|posts?|articles?|blogs?|videos?|logos?|designs?|banners?|reels?)\b/gi;

function countDecision(noun: string): string {
  if (/^page/.test(noun)) return "page_count";
  if (/^(option|concept|logo|design)/.test(noun)) return "concept_count";
  if (/^(revision|round)/.test(noun)) return "revision_rounds";
  if (/^screen/.test(noun)) return "other";
  return "content_quantity";
}

function countHits(text: string): RuleHit[] {
  return [...text.matchAll(COUNT)].map((m) => {
    const decisionKey = countDecision(m[2].toLowerCase());
    // Not in spec: "around 12 posts" is approximate, so the count is unclear (see DECISIONS.md).
    const approx = approxBefore(text, m.index);
    return {
      kind: "count",
      term: m[0],
      span: { start: m.index, end: m.index + m[0].length },
      category: DECISIONS.find((d) => d.key === decisionKey)?.category ?? "deliverables",
      label: approx ? "unclear" : "confirmed",
      reason: approx ? "Approximate number." : null,
      decisionKey,
      questionKey: approx ? "vague:quantity" : undefined,
    };
  });
}

const RELATIVE_WORDS =
  /\b(next|this|last|coming|within|in|after|ago|from now|tomorrow|today|tonight|day|days|week|weeks|weekend|month|months|year|years)\b/i;
const MONTH_NAME =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b|\d{1,2}[/.-]\d{1,2}/i;

function dateHits(text: string, ref: Date): RuleHit[] {
  const hits: RuleHit[] = [];
  for (const r of chrono.parse(text, ref, { forwardDate: true })) {
    const t = r.text;
    // "12 posts a month" is a frequency, and a bare time is not a deadline.
    if (/^an?\s+(day|week|month|year)$/i.test(t)) continue;
    if (/^(at\s+)?\d{1,2}(:\d{2})?\s*(am|pm)?$/i.test(t)) continue;
    // WhatsApp export timestamps ("[10:42 am, 3/12/2026] Ritu: …") are when a message was sent,
    // not a deadline: skip dates inside a "[…]" at the start of a line.
    const lineStart = text.lastIndexOf("\n", r.index - 1) + 1;
    if (/^\s*\[[^\]\n]*$/.test(text.slice(lineStart, r.index))) continue;
    const span = { start: r.index, end: r.index + t.length };
    const absolute = MONTH_NAME.test(t) && /\d/.test(t) && !RELATIVE_WORDS.test(t);
    const base = { kind: "date" as const, term: t, span, category: "dates" as const };
    // "April 2027" has a year but no day: not an exact date.
    if (absolute && r.start.isCertain("year") && r.start.isCertain("day")) {
      hits.push({ ...base, label: "confirmed", reason: null, decisionKey: "deadline_date" });
    } else {
      hits.push({
        ...base,
        label: "unclear",
        reason: absolute
          ? r.start.isCertain("year")
            ? "Day not stated."
            : "Year not stated."
          : "Relative to an unstated start date; confirm the exact date.",
        decisionKey: "deadline_date",
        questionKey: "vague:time",
      });
    }
  }
  return hits;
}

// Includes "before/by/…" or a Hinglish "se pehle / tak / ke baad" so the quote reads "before
// Diwali" or "Diwali se pehle", not just "Diwali".
const FESTIVALS = [
  "diwali",
  "deepavali",
  "holi",
  "eid",
  "christmas",
  "new year",
  "pongal",
  "onam",
  "navratri",
  "durga puja",
  "dussehra",
  "dasara",
  "ganesh chaturthi",
  "valentine'?s day",
  "mother'?s day",
  "black friday",
  "ganpati",
  "raksha bandhan",
  "rakhi",
  "janmashtami",
  "makar sankranti",
  "sankranti",
  "lohri",
  "baisakhi",
  "vaisakhi",
  "bihu",
  "gudi padwa",
  "ugadi",
  "akshaya tritiya",
  "karva chauth",
  "independence day",
  "republic day",
  "wedding season",
  "shaadi season",
  "summer",
  "winter",
  "festive season",
  "end of month",
  "end of year",
  "q[1-4]",
].join("|");
const FESTIVAL = new RegExp(
  String.raw`\b(?:(?:before|by|after|till|until|around|on|for)\s+)?(?:${FESTIVALS})\b` +
    String.raw`(?:\s+(?:se pehle|se pahle|ke pehle|tak|ke baad|ke aas paas))?`,
  "gi",
);

function festivalHits(text: string): RuleHit[] {
  return [...text.matchAll(FESTIVAL)].map((m) => ({
    kind: "festival",
    term: m[0],
    span: { start: m.index, end: m.index + m[0].length },
    category: "dates",
    label: "unclear",
    reason: "Confirm the exact calendar date.",
    decisionKey: "deadline_date",
    questionKey: "vague:time",
  }));
}

const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
const len = (s: Span) => s.end - s.start;

/**
 * Same-category overlapping hits collapse to one: unclear beats confirmed, then the longer span.
 * Near-number vague terms ("around") right before a money/count hit are dropped, since that
 * detector already marks the amount as approximate.
 */
function dedupe(hits: RuleHit[]): RuleHit[] {
  const amounts = hits.filter((h) => h.kind === "money" || h.kind === "count");
  const filtered = hits.filter(
    (h) =>
      !(
        LEXICON.some((e) => e.term === h.term && e.nearNumberOnly) &&
        amounts.some((a) => a.span.start >= h.span.end && a.span.start - h.span.end <= 3)
      ),
  );
  const ranked = [...filtered].sort(
    (a, b) =>
      Number(b.label === "unclear") - Number(a.label === "unclear") ||
      len(b.span) - len(a.span) ||
      a.span.start - b.span.start,
  );
  const kept: RuleHit[] = [];
  for (const h of ranked) {
    if (!kept.some((k) => k.category === h.category && overlaps(k.span, h.span))) kept.push(h);
  }
  return kept.sort((a, b) => a.span.start - b.span.start || a.span.end - b.span.end);
}

/** Spec §7.2. `ref` is the date relative expressions are resolved against. */
export function runRules(text: string, ref: Date = new Date()): RuleHit[] {
  return dedupe([
    ...vagueHits(text),
    ...referenceHits(text),
    ...moneyHits(text),
    ...countHits(text),
    ...dateHits(text, ref),
    ...festivalHits(text),
  ]);
}
