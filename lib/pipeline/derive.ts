import type { AnalysisResult, Question, ReviewItem } from "@/lib/types";
import { buildBrief } from "./brief";
import { gaps } from "./gaps";
import { buildQuestions, type Tone } from "./questions";

// Kept apart from index.ts so the browser bundle doesn't pull in the rules engine (chrono-node).

export type DeriveInput = Pick<
  AnalysisResult,
  "displayText" | "projectType" | "projectTypeSource" | "items"
> &
  Partial<Pick<AnalysisResult, "brief" | "checklist" | "questions">>;

/**
 * §7.5–7.7, pure: reruns on the client after label edits or a project-type change.
 * User edits to brief fields, checklist entries and questions are kept.
 */
export function derive(
  r: DeriveInput,
  { tone, hiddenQuestionItemIds = [] }: { tone: Tone; hiddenQuestionItemIds?: string[] },
): Pick<
  AnalysisResult,
  | "displayText"
  | "projectType"
  | "projectTypeSource"
  | "items"
  | "brief"
  | "checklist"
  | "questions"
> {
  const items: ReviewItem[] = gaps(r.items, r.projectType, r.displayText);
  const { brief, checklist } = buildBrief(
    items,
    r.projectType,
    r.projectTypeSource,
    r.brief && r.checklist ? { brief: r.brief, checklist: r.checklist } : undefined,
  );
  const questions: Question[] = buildQuestions(items, tone, {
    previous: r.questions,
    hiddenItemIds: hiddenQuestionItemIds,
  });
  return {
    displayText: r.displayText,
    projectType: r.projectType,
    projectTypeSource: r.projectTypeSource,
    items,
    brief,
    checklist,
    questions,
  };
}
