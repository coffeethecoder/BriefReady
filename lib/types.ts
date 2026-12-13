export type Label = "confirmed" | "unclear" | "missing";

export type Category =
  | "deliverables"
  | "features"
  | "content"
  | "dates"
  | "budget"
  | "responsibilities"
  | "constraints"
  | "acceptance";

export type ProjectType =
  "website" | "mobile_app" | "branding_design" | "content_marketing" | "other";

export const CATEGORIES: Category[] = [
  "deliverables",
  "features",
  "content",
  "dates",
  "budget",
  "responsibilities",
  "constraints",
  "acceptance",
];

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: "Website",
  mobile_app: "Mobile app",
  branding_design: "Branding / design",
  content_marketing: "Content marketing",
  other: "Other",
};

export type ItemSource = "model" | "rules" | "checklist" | "user";
export type Priority = "blocking" | "quality" | "nice";

export interface Span {
  start: number;
  end: number;
} // [start, end) in displayed text

export interface ReviewItem {
  id: string; // stable: hash(category+decisionKey+span) or nanoid
  category: Category;
  label: Label;
  statement: string; // neutral restatement, ≤140 chars
  quote: string | null; // exact text from request; null only for 'missing'
  span: Span | null; // set by verifier; null only for 'missing'
  reason: string | null; // required for unclear & missing
  decisionKey: string; // from decisions.ts, or 'other'
  vagueTerms: string[]; // lexicon terms found inside the quote
  questionKey?: string; // question template for unclear items (e.g. "vague:time")
  source: ItemSource;
  editedByUser: boolean;
  userNote?: string; // e.g. "confirmed by client on call, 5 Dec"
  reply?: { quote: string }; // set by the client-reply step: exact words from the client's reply
  dismissed: boolean;
}

export type BriefSectionId =
  | "overview"
  | "deliverables"
  | "features"
  | "content"
  | "timeline"
  | "budget"
  | "responsibilities"
  | "constraints"
  | "acceptance";

export interface Decision {
  key: string;
  label: string; // "Number of pages"
  category: Category;
  priority: Priority;
  appliesTo: ProjectType[] | "all";
  hints: string[]; // keywords that suggest it is mentioned (rules fallback)
  briefSection: BriefSectionId;
  reason: string; // shown on missing items
}

export interface BriefField {
  id: string;
  label: string;
  value: string | null; // null → render "To be confirmed"
  clientSaid?: string; // for unclear: the vague quote, shown as a hint
  sourceItemIds: string[];
  editedByUser: boolean;
}

export interface BriefSection {
  id: BriefSectionId;
  title: string;
  fields: BriefField[];
}

export interface ChecklistEntry {
  id: string;
  text: string;
  confirmed: boolean;
  sourceItemIds: string[];
  editedByUser: boolean;
}

export interface Question {
  id: string;
  itemId: string;
  decisionKey: string;
  priority: Priority;
  text: string;
  editedByUser: boolean;
}

export interface AnalysisResult {
  version: 1;
  displayText: string; // original, or masked if masking on; ALL spans refer to this
  masked: boolean;
  projectType: ProjectType;
  projectTypeSource: "model" | "rules" | "user";
  items: ReviewItem[];
  brief: BriefSection[];
  checklist: ChecklistEntry[];
  questions: Question[];
  mode: "full" | "rules_only";
  stats: { droppedUnverified: number; downgraded: number; addedFromRules: number; ms: number };
}
