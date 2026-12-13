import { z } from "zod";
import { CATEGORIES, PROJECT_TYPE_LABELS, type Category, type ProjectType } from "@/lib/types";
import type { State } from "./store";

// Saved drafts come from localStorage, which a user (or an older version of the app) may have
// left in any shape. Check them before rendering, so a bad draft can't crash the page.

const projectType = z.enum(Object.keys(PROJECT_TYPE_LABELS) as [ProjectType, ...ProjectType[]]);
const priority = z.enum(["blocking", "quality", "nice"]);
const span = z.object({ start: z.number().int().min(0), end: z.number().int().min(0) });

const item = z.object({
  id: z.string(),
  category: z.enum(CATEGORIES as [Category, ...Category[]]),
  label: z.enum(["confirmed", "unclear", "missing"]),
  statement: z.string(),
  quote: z.string().nullable(),
  span: span.nullable(),
  reason: z.string().nullable(),
  decisionKey: z.string(),
  vagueTerms: z.array(z.string()),
  questionKey: z.string().optional(),
  source: z.enum(["model", "rules", "checklist", "user"]),
  editedByUser: z.boolean(),
  userNote: z.string().optional(),
  reply: z.object({ quote: z.string() }).optional(),
  dismissed: z.boolean(),
});

const result = z
  .object({
    version: z.literal(1),
    displayText: z.string(),
    masked: z.boolean(),
    projectType,
    projectTypeSource: z.enum(["model", "rules", "user"]),
    items: z.array(item),
    brief: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        fields: z.array(
          z.object({
            id: z.string(),
            label: z.string(),
            value: z.string().nullable(),
            clientSaid: z.string().optional(),
            sourceItemIds: z.array(z.string()),
            editedByUser: z.boolean(),
          }),
        ),
      }),
    ),
    checklist: z.array(
      z.object({
        id: z.string(),
        text: z.string(),
        confirmed: z.boolean(),
        sourceItemIds: z.array(z.string()),
        editedByUser: z.boolean(),
      }),
    ),
    questions: z.array(
      z.object({
        id: z.string(),
        itemId: z.string(),
        decisionKey: z.string(),
        priority,
        text: z.string(),
        editedByUser: z.boolean(),
      }),
    ),
    mode: z.enum(["full", "rules_only"]),
    stats: z.object({
      droppedUnverified: z.number(),
      downgraded: z.number(),
      addedFromRules: z.number(),
      ms: z.number(),
    }),
  })
  // Every span must point inside the text it highlights.
  .refine((r) =>
    r.items.every(
      (i) => !i.span || (i.span.start < i.span.end && i.span.end <= r.displayText.length),
    ),
  );

const draft = z.object({
  text: z.string(),
  mask: z.boolean(),
  result: result.nullable(),
  editingRequest: z.boolean(),
  tone: z.enum(["friendly", "formal"]),
  hiddenQuestionItemIds: z.array(z.string()),
  projectTypeChoice: z.union([projectType, z.literal("auto")]),
  replyText: z.string().default(""), // absent in drafts saved before the client-reply step
});

/** A saved draft, checked; null if it is missing, corrupt or from an incompatible version. */
export function parseDraft(raw: string | null): Partial<State> | null {
  if (!raw) return null;
  try {
    const parsed = draft.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as Partial<State>) : null;
  } catch {
    return null;
  }
}
