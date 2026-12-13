import { decisionsFor } from "@/lib/data/decisions";
import type { ProjectType, ReviewItem } from "@/lib/types";
import { normalise } from "./prepare";
import { sortItems } from "./verify";

const MAX_OTHER_MISSING = 3;
const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}_]/u.test(c);

/** Hint present as a whole word (boundaries only where the hint itself starts/ends with a letter). */
function hasHint(text: string, hint: string): boolean {
  for (let at = text.indexOf(hint); at >= 0; at = text.indexOf(hint, at + 1)) {
    const end = at + hint.length;
    if (isWordChar(hint[0]) && isWordChar(text[at - 1])) continue;
    if (isWordChar(hint.at(-1)) && isWordChar(text[end])) continue;
    return true;
  }
  return false;
}

/**
 * Spec §7.5. Pure: reruns on the client when labels or the project type change.
 * Checklist-made missing items are rebuilt each time unless the user edited them.
 */
export function gaps(
  items: ReviewItem[],
  projectType: ProjectType,
  displayText: string,
): ReviewItem[] {
  const decisions = decisionsFor(projectType);
  const byKey = new Map(decisions.map((d) => [d.key, d]));
  const text = normalise(displayText).text;
  const live = (i: ReviewItem) => !i.dismissed;
  const covered = new Set(
    items.filter((i) => live(i) && i.label !== "missing").map((i) => i.decisionKey),
  );

  let otherMissing = 0;
  const kept = items.filter((i) => {
    if (i.editedByUser || i.label !== "missing") return true;
    if (i.source === "checklist") return false; // rebuilt below
    if (i.decisionKey === "other") return ++otherMissing <= MAX_OTHER_MISSING;
    // Model "missing" that contradicts a stated item, doesn't apply to this project type, or whose
    // checklist hints appear in the request (the same test the checklist itself uses).
    const d = byKey.get(i.decisionKey);
    return !!d && !covered.has(d.key) && !d.hints.some((h) => hasHint(text, h));
  });

  const present = new Set(kept.map((i) => i.decisionKey));
  for (const d of decisions) {
    if (present.has(d.key)) continue;
    if (d.hints.some((h) => hasHint(text, h))) continue; // a hint only prevents "missing"
    kept.push({
      id: `checklist-${d.key}`,
      category: d.category,
      label: "missing",
      statement: `${d.label}: not stated`,
      quote: null,
      span: null,
      reason: d.reason,
      decisionKey: d.key,
      vagueTerms: [],
      source: "checklist",
      editedByUser: false,
      dismissed: false,
    });
  }
  return sortItems(kept);
}
