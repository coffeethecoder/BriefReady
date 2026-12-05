import { DECISIONS } from "@/lib/data/decisions";
import { LEXICON } from "@/lib/data/lexicon";
import { CATEGORIES, type Category, type Label, type ReviewItem, type Span } from "@/lib/types";
import { normalise, toSpan } from "./prepare";
import type { RuleHit } from "./rules";

/** One item as proposed by the model (validated by lib/llm/schema.ts). */
export interface ModelItem {
  category: Category;
  label: Label;
  statement: string;
  quote: string | null;
  reason: string | null;
  decisionKey: string;
}

export interface VerifyStats {
  droppedUnverified: number;
  downgraded: number;
  addedFromRules: number;
}

const VAGUE_KINDS = new Set(LEXICON.map((e) => e.kind as string));
const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
const inside = (inner: Span, outer: Span) => inner.start >= outer.start && inner.end <= outer.end;
const decisionLabel = (key: string) => DECISIONS.find((d) => d.key === key)?.label;

/** All [start, end) occurrences of the normalised quote in the normalised text. */
function occurrences(hay: string, needle: string): [number, number][] {
  const out: [number, number][] = [];
  if (!needle) return out;
  for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + 1)) {
    out.push([at, at + needle.length]);
  }
  return out;
}

/** Confirmed: the request's own words (brief field labels give the context). */
function statementForHit(h: RuleHit, quote: string): string {
  if (h.kind === "reference_product") return `Refers to another product: "${quote}"`;
  if (h.label === "confirmed") return quote.charAt(0).toUpperCase() + quote.slice(1);
  const label = decisionLabel(h.decisionKey);
  return label ? `${label}: "${quote}"` : `"${quote}" is not specific`;
}

/**
 * Spec §7.4 (H1, H3). Model items must quote the request exactly (after normalisation) or are
 * dropped; confirmed items containing vague terms are downgraded; rule hits not covered by a
 * kept item are added; same-category overlaps are merged. `modelItems === null` = rules-only.
 */
export function verify(
  displayText: string,
  modelItems: ModelItem[] | null,
  hits: RuleHit[],
): { items: ReviewItem[]; stats: VerifyStats } {
  const stats: VerifyStats = { droppedUnverified: 0, downgraded: 0, addedFromRules: 0 };
  const norm = normalise(displayText);
  const used = new Set<string>();
  const items: ReviewItem[] = [];

  for (const m of modelItems ?? []) {
    const base = {
      category: m.category,
      statement: m.statement,
      reason: m.reason,
      decisionKey: m.decisionKey,
      vagueTerms: [] as string[],
      source: "model" as const,
      editedByUser: false,
      dismissed: false,
    };
    if (m.label === "missing") {
      if (m.quote === null)
        items.push({ ...base, id: "", label: "missing", quote: null, span: null });
      continue;
    }
    if (!m.quote) {
      stats.droppedUnverified++;
      continue;
    }
    const occ = occurrences(norm.text, normalise(m.quote).text.trim());
    const pick = occ.find(([s, e]) => !used.has(`${m.category}:${s}:${e}`)) ?? occ[0];
    if (!pick) {
      stats.droppedUnverified++; // H1: no citation, no claim
      continue;
    }
    used.add(`${m.category}:${pick[0]}:${pick[1]}`);
    const span = toSpan(norm, pick[0], pick[1]);
    items.push({
      ...base,
      id: "",
      label: m.label,
      quote: displayText.slice(span.start, span.end),
      span,
    });
  }

  // H3 + §7.4.4: vague terms inside the quote, or same-category unclear rule hits overlapping it.
  for (const it of items) {
    if (!it.span) continue;
    const vague = hits.filter((h) => VAGUE_KINDS.has(h.kind) && inside(h.span, it.span!));
    it.vagueTerms = vague.map((h) => h.term);
    if (it.label !== "confirmed") {
      if (vague[0]) it.questionKey = vague[0].questionKey;
      continue;
    }
    const why =
      vague[0] ??
      hits.find(
        (h) => h.label === "unclear" && h.category === it.category && overlaps(h.span, it.span!),
      );
    if (why) {
      it.label = "unclear";
      it.reason = why.reason;
      it.questionKey = why.questionKey;
      stats.downgraded++;
    }
  }

  // §7.4.5: rule hits not covered by any kept item.
  const kept = items.filter((i) => i.span);
  for (const h of hits) {
    if (kept.some((i) => overlaps(i.span!, h.span))) continue;
    const quote = displayText.slice(h.span.start, h.span.end);
    items.push({
      id: "",
      category: h.category,
      label: h.label,
      statement: statementForHit(h, quote),
      quote,
      span: h.span,
      reason: h.reason,
      decisionKey: h.decisionKey,
      vagueTerms: VAGUE_KINDS.has(h.kind) ? [h.term] : [],
      questionKey: h.questionKey,
      source: "rules",
      editedByUser: false,
      dismissed: false,
    });
    stats.addedFromRules++;
  }

  return { items: assignIds(sortItems(merge(items, displayText))), stats };
}

/** §7.4.6: same category + overlapping spans → one item; unclear beats confirmed. */
function merge(items: ReviewItem[], displayText: string): ReviewItem[] {
  const out: ReviewItem[] = [];
  for (const it of items) {
    const twin = it.span
      ? out.find((o) => o.span && o.category === it.category && overlaps(o.span, it.span!))
      : undefined;
    if (!twin) {
      out.push({ ...it });
      continue;
    }
    const strict = it.label === "unclear" && twin.label !== "unclear" ? it : twin;
    const span = {
      start: Math.min(twin.span!.start, it.span!.start),
      end: Math.max(twin.span!.end, it.span!.end),
    };
    Object.assign(twin, {
      label: strict.label,
      questionKey: strict.questionKey ?? twin.questionKey ?? it.questionKey,
      decisionKey: twin.decisionKey !== "other" ? twin.decisionKey : it.decisionKey,
      statement: it.statement.length > twin.statement.length ? it.statement : twin.statement,
      reason: [...new Set([twin.reason, it.reason].filter(Boolean))].join(" ") || null,
      vagueTerms: [...new Set([...twin.vagueTerms, ...it.vagueTerms])],
      span,
      quote: displayText.slice(span.start, span.end), // still exact request text (H1)
    });
  }
  return out;
}

export function sortItems(items: ReviewItem[]): ReviewItem[] {
  return [...items].sort(
    (a, b) =>
      CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
      (a.span?.start ?? Infinity) - (b.span?.start ?? Infinity),
  );
}

function assignIds(items: ReviewItem[]): ReviewItem[] {
  const seen = new Set<string>();
  return items.map((it) => {
    let id = `${it.source}-${it.decisionKey}-${it.span ? `${it.span.start}-${it.span.end}` : "m"}`;
    for (let n = 2; seen.has(id); n++) id = `${id.replace(/~\d+$/, "")}~${n}`;
    seen.add(id);
    return { ...it, id };
  });
}
