import { z } from "zod";
import { DECISIONS } from "@/lib/data/decisions";
import type { ModelOutput } from "@/lib/pipeline";
import type { ModelItem } from "@/lib/pipeline/verify";
import { CATEGORIES, type Category, type ProjectType } from "@/lib/types";

const PROJECT_TYPES: ProjectType[] = [
  "website",
  "mobile_app",
  "branding_design",
  "content_marketing",
  "other",
];
const KEYS = new Set(DECISIONS.map((d) => d.key));
const text = z
  .string()
  .nullish()
  .transform((s) => s?.trim() || null);

const Top = z.object({ projectType: z.unknown(), items: z.array(z.unknown()) });
const Item = z.object({
  category: z.enum(CATEGORIES as [Category, ...Category[]]),
  label: z.enum(["confirmed", "unclear", "missing"]),
  statement: z.string().trim().min(1),
  quote: text,
  reason: text,
  decisionKey: text,
});

/**
 * Spec §7.3.2 post-checks. A reply that isn't a JSON object with an items array is invalid (→ retry
 * or rules-only). Single bad items are dropped rather than failing the whole reply, since free
 * models slip more often; every kept quote is still checked against the request by verify (H1).
 */
export function parseModelOutput(reply: string): ModelOutput | null {
  let json: unknown;
  try {
    // Tolerate code fences or a sentence around the object.
    json = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
  const top = Top.safeParse(json);
  if (!top.success) return null;

  const items: ModelItem[] = [];
  for (const raw of top.data.items.slice(0, 40)) {
    const p = Item.safeParse(raw);
    if (!p.success) continue;
    const { category, label, statement, reason } = p.data;
    const quote = label === "missing" ? null : p.data.quote;
    if (label !== "missing" && !quote) continue; // H1: no quote, no claim
    if (label !== "confirmed" && !reason) continue;
    const decisionKey =
      p.data.decisionKey && KEYS.has(p.data.decisionKey) ? p.data.decisionKey : "other";
    items.push({ category, label, statement: statement.slice(0, 140), quote, reason, decisionKey });
  }
  const pt = top.data.projectType as ProjectType;
  return { projectType: PROJECT_TYPES.includes(pt) ? pt : "other", items };
}
