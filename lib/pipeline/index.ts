import type { AnalysisResult, ProjectType, Question, ReviewItem } from "@/lib/types";
import { buildBrief } from "./brief";
import { gaps } from "./gaps";
import { prepare } from "./prepare";
import { classifyProjectType } from "./projectType";
import { buildQuestions, type Tone } from "./questions";
import { runRules } from "./rules";
import { verify, type ModelItem } from "./verify";

export interface ModelOutput {
  projectType: ProjectType;
  items: ModelItem[];
}

/** The model step: returns null on timeout/error/invalid output (→ rules-only mode, H8). */
export type ProposeFn = (displayText: string) => Promise<ModelOutput | null>;

export interface AnalyzeOptions {
  mask?: boolean;
  projectTypeOverride?: ProjectType | null;
  maxChars?: number;
  propose?: ProposeFn | null;
  now?: Date;
}

export type AnalyzeResponse =
  { ok: true; result: AnalysisResult } | { ok: false; error: "too_short" | "too_long" };

/** Spec §7: prepare → rules + model in parallel → verify → gaps → brief → questions. */
export async function analyze(text: string, opts: AnalyzeOptions = {}): Promise<AnalyzeResponse> {
  const started = Date.now();
  const prep = prepare(text, { mask: opts.mask, maxChars: opts.maxChars });
  if (!prep.ok) return prep;
  const { displayText } = prep;

  const [rules, model] = await Promise.allSettled([
    Promise.resolve(runRules(displayText, opts.now)),
    opts.propose ? opts.propose(displayText) : Promise.resolve(null),
  ]);
  if (rules.status === "rejected") throw rules.reason;
  const modelOut = model.status === "fulfilled" ? model.value : null;

  const { items, stats } = verify(displayText, modelOut?.items ?? null, rules.value);

  let projectType: ProjectType;
  let projectTypeSource: AnalysisResult["projectTypeSource"];
  if (opts.projectTypeOverride) {
    [projectType, projectTypeSource] = [opts.projectTypeOverride, "user"];
  } else if (modelOut && modelOut.projectType !== "other") {
    [projectType, projectTypeSource] = [modelOut.projectType, "model"];
  } else {
    [projectType, projectTypeSource] = [classifyProjectType(displayText), "rules"];
  }

  const base = { displayText, projectType, projectTypeSource, items };
  return {
    ok: true,
    result: {
      version: 1,
      masked: prep.masked,
      mode: modelOut ? "full" : "rules_only",
      ...derive(base, { tone: "friendly" }),
      stats: { ...stats, ms: Date.now() - started },
    },
  };
}

type DeriveInput = Pick<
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
