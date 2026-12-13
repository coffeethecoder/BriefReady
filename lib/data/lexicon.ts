import type { Category } from "@/lib/types";

export type VagueKind =
  | "time"
  | "time-relative"
  | "style"
  | "usability"
  | "tech-vague"
  | "quantity"
  | "hedge"
  | "scope-wide"
  | "budget"
  | "responsibility";

export interface LexiconEntry {
  term: string;
  kind: VagueKind;
  category: Category;
  reason: string;
  questionKey: string; // key in questionTemplates.ts
  nearNumberOnly?: boolean; // flag only within 3 words of a number
}

type KindDef = {
  kind: VagueKind;
  category: Category;
  reason: string;
  questionKey: string;
  terms: string[];
};

// Spec §10. Terms are lowercase; matching (case, word boundaries, longest match) lives in rules.ts.
const KINDS: KindDef[] = [
  {
    kind: "time",
    category: "dates",
    reason: "No date is given.",
    questionKey: "vague:time",
    terms: [
      "asap",
      "as soon as possible",
      "quickly",
      "jaldi",
      "quick",
      "fast",
      "urgent",
      "urgently",
      "soon",
      "at the earliest",
      "immediately",
      "shortly",
      "right away",
      "whenever",
      "flexible timeline",
      "no rush",
    ],
  },
  {
    kind: "time-relative",
    category: "dates",
    reason: "Relative to an unstated start date.",
    questionKey: "vague:time",
    terms: [
      "next week",
      "this week",
      "next month",
      "end of month",
      "end of the month",
      "few days",
      "couple of days",
      "few weeks",
      "in a while",
    ],
  },
  {
    kind: "style",
    category: "constraints",
    reason: "Subjective — needs a reference or example.",
    questionKey: "vague:style",
    terms: [
      "modern",
      "clean",
      "simple",
      "minimal",
      "minimalistic",
      "sleek",
      "professional",
      "premium",
      "classy",
      "elegant",
      "attractive",
      "beautiful",
      "nice",
      "cool",
      "trendy",
      "stylish",
      "unique",
      "eye-catching",
      "stunning",
      "creative",
      "fresh",
      "catchy",
      "aesthetic",
      "world-class",
      "high quality",
      "best",
      "top-notch",
    ],
  },
  {
    kind: "usability",
    category: "constraints",
    reason: "Not measurable as written.",
    questionKey: "vague:usability",
    terms: ["user-friendly", "user friendly", "easy to use", "intuitive", "seamless", "smooth"],
  },
  {
    kind: "tech-vague",
    category: "constraints",
    reason: "No checkable standard is stated.",
    questionKey: "vague:usability",
    terms: [
      "responsive",
      "mobile friendly",
      "mobile-friendly",
      "fast loading",
      "scalable",
      "secure",
      "robust",
      "seo friendly",
      "seo-friendly",
      "seo optimized",
      "optimised",
      "high performance",
      "latest technology",
    ],
  },
  {
    kind: "quantity",
    category: "deliverables",
    reason: "Quantity not specified.",
    questionKey: "vague:quantity",
    terms: [
      "a few",
      "few",
      "some",
      "several",
      "many",
      "multiple",
      "various",
      "lots of",
      "a lot of",
      "basic",
      "small",
      "big",
      "etc",
      "etc.",
      "and so on",
      "and more",
    ],
  },
  {
    kind: "hedge",
    category: "features",
    reason: "Conditional or open-ended.",
    questionKey: "vague:hedge",
    terms: [
      "if possible",
      "maybe",
      "possibly",
      "optional",
      "nice to have",
      "should be able to",
      "could",
      // put off for later: not agreed yet
      "can come later",
      "come later",
      "can wait",
      "for now",
      "later on",
      "later stage",
      "phase 2",
      "decide later",
      "figure out",
      "something like",
      "kind of",
      "sort of",
      "similar to",
      "standard",
      "typical",
      "normal",
      "usual",
      "as needed",
      "as required",
      "as appropriate",
      "where necessary",
      "whatever is needed",
    ],
  },
  {
    kind: "scope-wide",
    category: "deliverables",
    reason: "Scope boundary not defined.",
    questionKey: "vague:scope",
    terms: [
      "all the features",
      "full",
      "complete",
      "end-to-end",
      "everything",
      "fully functional",
      "all-in-one",
    ],
  },
  {
    kind: "budget",
    category: "budget",
    reason: "Budget not exact.",
    questionKey: "vague:budget",
    terms: [
      "cheap",
      "affordable",
      "low budget",
      "reasonable",
      "not too expensive",
      "flexible budget",
      "around",
      "approx",
      "approximately",
      "roughly",
      "about",
      "~",
    ],
  },
  {
    kind: "responsibility",
    category: "responsibilities",
    reason: "Who is responsible, and for how long, is not clear.",
    questionKey: "vague:responsibility",
    terms: [
      "you can handle",
      "you decide",
      "up to you",
      "help with",
      "take care of",
      "handle",
      "someone",
      "support",
      "maintain",
      "manage",
    ],
  },
];

// Spec §10: "around/about/~ only flagged when within 3 words of a number".
const NEAR_NUMBER_ONLY = new Set(["around", "about", "~"]);

export const LEXICON: LexiconEntry[] = KINDS.flatMap(({ terms, ...rest }) =>
  terms.map((term) => ({
    term,
    ...rest,
    ...(NEAR_NUMBER_ONLY.has(term) ? { nearNumberOnly: true } : {}),
  })),
);
