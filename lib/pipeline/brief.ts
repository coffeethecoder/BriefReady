import { DECISIONS, decisionsFor } from "@/lib/data/decisions";
import {
  PROJECT_TYPE_LABELS,
  type BriefField,
  type BriefSection,
  type BriefSectionId,
  type ChecklistEntry,
  type ProjectType,
  type ReviewItem,
} from "@/lib/types";

export const SECTION_TITLES: Record<BriefSectionId, string> = {
  overview: "Overview",
  deliverables: "Deliverables",
  features: "Features",
  content: "Content",
  timeline: "Timeline",
  budget: "Budget",
  responsibilities: "Responsibilities",
  constraints: "Constraints",
  acceptance: "Acceptance",
};

const SECTION_IDS = Object.keys(SECTION_TITLES) as BriefSectionId[];
const sectionOf = (category: ReviewItem["category"]) =>
  DECISIONS.find((d) => d.category === category)!.briefSection;

/**
 * User-edited fields/entries from a previous build replace their fresh twins. With
 * `appendOrphans`, edited entries with no fresh twin (e.g. user-added) are kept at the end.
 */
function keepEdits<T extends { id: string; editedByUser: boolean }>(
  fresh: T[],
  previous: T[] | undefined,
  appendOrphans = false,
): T[] {
  const edited = new Map((previous ?? []).filter((p) => p.editedByUser).map((p) => [p.id, p]));
  const out = fresh.map((f) => edited.get(f.id) ?? f);
  if (appendOrphans) for (const [id, p] of edited) if (!out.some((o) => o.id === id)) out.push(p);
  return out;
}

/**
 * Spec §7.6 (H2): field values come ONLY from non-dismissed confirmed items.
 * Unclear items may only add a `clientSaid` hint to an otherwise empty field.
 */
export function buildBrief(
  items: ReviewItem[],
  projectType: ProjectType,
  projectTypeSource: "model" | "rules" | "user",
  previous?: { brief: BriefSection[]; checklist: ChecklistEntry[] },
): { brief: BriefSection[]; checklist: ChecklistEntry[] } {
  const live = items.filter((i) => !i.dismissed);
  const confirmed = live.filter((i) => i.label === "confirmed");
  const unclear = live.filter((i) => i.label === "unclear");
  const join = (xs: ReviewItem[]) => (xs.length ? xs.map((x) => x.statement).join("; ") : null);

  const fields: Record<BriefSectionId, BriefField[]> = Object.fromEntries(
    SECTION_IDS.map((id) => [id, []]),
  ) as unknown as Record<BriefSectionId, BriefField[]>;

  const deliverables = confirmed.filter((i) => i.category === "deliverables");
  fields.overview.push(
    {
      id: "overview-project_type",
      label: "Project type",
      value:
        PROJECT_TYPE_LABELS[projectType] +
        (projectTypeSource === "user" ? "" : " (detected — change if wrong)"),
      sourceItemIds: [],
      editedByUser: false,
    },
    {
      id: "overview-summary",
      label: "Summary",
      value: join(deliverables),
      sourceItemIds: deliverables.map((i) => i.id),
      editedByUser: false,
    },
  );

  for (const d of decisionsFor(projectType)) {
    const yes = confirmed.filter((i) => i.decisionKey === d.key);
    const vague = unclear.find((i) => i.decisionKey === d.key);
    fields[d.briefSection].push({
      id: `${d.briefSection}-${d.key}`,
      label: d.label,
      value: join(yes),
      ...(!yes.length && vague?.quote ? { clientSaid: vague.quote } : {}),
      sourceItemIds: (yes.length ? yes : vague ? [vague] : []).map((i) => i.id),
      editedByUser: false,
    });
  }

  // Confirmed items with no applicable decision become extra fields in their category's section.
  const known = new Set(decisionsFor(projectType).map((d) => d.key));
  for (const i of confirmed.filter((i) => !known.has(i.decisionKey))) {
    fields[sectionOf(i.category)].push({
      id: `extra-${i.id}`,
      label: "Also stated",
      value: i.statement,
      sourceItemIds: [i.id],
      editedByUser: false,
    });
  }

  const prevFields = previous?.brief.flatMap((s) => s.fields);
  const brief = SECTION_IDS.map((id) => ({
    id,
    title: SECTION_TITLES[id],
    fields: keepEdits(fields[id], prevFields),
  })).filter((s) => s.fields.length);

  // Checklist: confirmed deliverables/features, then one TBC entry per open decision.
  const isScope = (i: ReviewItem) => i.category === "deliverables" || i.category === "features";
  const checklist: ChecklistEntry[] = confirmed.filter(isScope).map((i) => ({
    id: `check-${i.id}`,
    text: i.statement,
    confirmed: true,
    sourceItemIds: [i.id],
    editedByUser: false,
  }));
  const seen = new Set<string>();
  for (const i of live.filter((i) => i.label !== "confirmed" && isScope(i))) {
    if (i.decisionKey !== "other" && seen.has(i.decisionKey)) continue;
    seen.add(i.decisionKey);
    checklist.push({
      id: `check-${i.id}`,
      text: i.statement,
      confirmed: false,
      sourceItemIds: [i.id],
      editedByUser: false,
    });
  }

  return { brief, checklist: keepEdits(checklist, previous?.checklist, true) };
}

/** The final "To be confirmed" list: every non-dismissed unclear and missing item. */
export function toBeConfirmed(items: ReviewItem[]): ReviewItem[] {
  return items.filter((i) => !i.dismissed && i.label !== "confirmed");
}
