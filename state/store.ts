import { applyReply, type ReplyAnswer } from "@/lib/pipeline/applyReply";
import { derive } from "@/lib/pipeline/derive";
import type { Tone } from "@/lib/pipeline/questions";
import type { AnalysisResult, ProjectType, Question, ReviewItem } from "@/lib/types";

export const DRAFT_KEY = "briefready:draft:v1";

export type ApiError = { code: string; retryAfterSec?: number };

export interface State {
  text: string;
  mask: boolean;
  projectTypeChoice: ProjectType | "auto"; // used for the next analysis
  status: "idle" | "loading" | "done" | "error";
  error: ApiError | null;
  result: AnalysisResult | null;
  editingRequest: boolean;
  tone: Tone;
  hiddenQuestionItemIds: string[];
  activeItemId: string | null;
  replyText: string; // the client's reply, for the client-reply step (browser only)
}

export const initialState: State = {
  text: "",
  mask: false,
  projectTypeChoice: "auto",
  status: "idle",
  error: null,
  result: null,
  editingRequest: true,
  tone: "friendly",
  hiddenQuestionItemIds: [],
  activeItemId: null,
  replyText: "",
};

export type Action =
  | { type: "setText"; text: string }
  | { type: "setMask"; mask: boolean }
  | { type: "setProjectType"; projectType: ProjectType | "auto" }
  | { type: "analyzeStart" }
  | { type: "analyzeSuccess"; result: AnalysisResult }
  | { type: "analyzeError"; error: ApiError }
  | { type: "editRequest" }
  | { type: "updateItem"; id: string; patch: Partial<ReviewItem> }
  | { type: "updateField"; id: string; value: string }
  | { type: "toggleChecklist"; id: string }
  | { type: "setTone"; tone: Tone }
  | { type: "updateQuestion"; id: string; text: string }
  | { type: "moveQuestion"; id: string; by: -1 | 1 }
  | { type: "deleteQuestion"; id: string }
  | { type: "addQuestion" }
  | { type: "setActive"; id: string | null }
  | { type: "restore"; state: Partial<State> }
  | { type: "setReply"; text: string }
  | { type: "applyReply"; answers: ReplyAnswer[] }
  | { type: "clear" };

/** Rerun gaps → brief → questions after an edit (spec §7.5–7.7, task 2.5). */
function rederive(s: State, result: AnalysisResult): State {
  return {
    ...s,
    result: {
      ...result,
      ...derive(result, { tone: s.tone, hiddenQuestionItemIds: s.hiddenQuestionItemIds }),
    },
  };
}

export function hasUserEdits(r: AnalysisResult | null): boolean {
  if (!r) return false;
  return (
    r.items.some((i) => i.editedByUser) ||
    r.brief.some((s) => s.fields.some((f) => f.editedByUser)) ||
    r.checklist.some((c) => c.editedByUser) ||
    r.questions.some((q) => q.editedByUser)
  );
}

export function reducer(s: State, a: Action): State {
  const r = s.result;
  switch (a.type) {
    case "setText":
      return { ...s, text: a.text };
    case "setMask":
      return { ...s, mask: a.mask };
    case "setProjectType":
      if (!r || a.projectType === "auto") return { ...s, projectTypeChoice: a.projectType };
      return rederive(
        { ...s, projectTypeChoice: a.projectType },
        { ...r, projectType: a.projectType, projectTypeSource: "user" },
      );
    case "analyzeStart":
      return { ...s, status: "loading", error: null };
    case "analyzeSuccess":
      return {
        ...s,
        status: "done",
        result: a.result,
        editingRequest: false,
        hiddenQuestionItemIds: [],
        activeItemId: null,
        replyText: "",
        projectTypeChoice: a.result.projectTypeSource === "user" ? a.result.projectType : "auto",
        tone: "friendly",
      };
    case "analyzeError":
      return { ...s, status: "error", error: a.error };
    case "editRequest":
      return { ...s, editingRequest: true };
    case "updateItem":
      if (!r) return s;
      return rederive(s, {
        ...r,
        items: r.items.map((i) => (i.id === a.id ? { ...i, ...a.patch, editedByUser: true } : i)),
      });
    case "updateField":
      if (!r) return s;
      return {
        ...s,
        result: {
          ...r,
          brief: r.brief.map((sec) => ({
            ...sec,
            fields: sec.fields.map((f) =>
              f.id === a.id
                ? { ...f, value: a.value.trim() ? a.value : null, editedByUser: true }
                : f,
            ),
          })),
        },
      };
    case "toggleChecklist":
      if (!r) return s;
      return {
        ...s,
        result: {
          ...r,
          checklist: r.checklist.map((c) =>
            c.id === a.id ? { ...c, confirmed: !c.confirmed, editedByUser: true } : c,
          ),
        },
      };
    case "setTone":
      return r ? rederive({ ...s, tone: a.tone }, r) : { ...s, tone: a.tone };
    case "updateQuestion":
      return withQuestions(s, (qs) =>
        qs.map((q) => (q.id === a.id ? { ...q, text: a.text, editedByUser: true } : q)),
      );
    case "moveQuestion":
      return withQuestions(s, (qs) => {
        const i = qs.findIndex((q) => q.id === a.id);
        const j = i + a.by;
        if (i < 0 || j < 0 || j >= qs.length) return qs;
        const next = qs.map((q) => ({ ...q, editedByUser: true })); // order is now the user's
        [next[i], next[j]] = [next[j], next[i]];
        return next;
      });
    case "deleteQuestion": {
      const q = r?.questions.find((x) => x.id === a.id);
      const hidden = q?.itemId ? [...s.hiddenQuestionItemIds, q.itemId] : s.hiddenQuestionItemIds;
      return withQuestions({ ...s, hiddenQuestionItemIds: hidden }, (qs) =>
        qs.filter((x) => x.id !== a.id),
      );
    }
    case "addQuestion":
      return withQuestions(s, (qs) => [
        ...qs,
        {
          id: `q-user-${Date.now()}`,
          itemId: "",
          decisionKey: "other",
          priority: "quality",
          text: "",
          editedByUser: true,
        },
      ]);
    case "setActive":
      return s.activeItemId === a.id ? s : { ...s, activeItemId: a.id };
    case "restore":
      return { ...s, ...a.state, status: a.state.result ? "done" : "idle", error: null };
    case "setReply":
      return { ...s, replyText: a.text };
    case "applyReply":
      return r ? rederive(s, { ...r, items: applyReply(r.items, a.answers) }) : s;
    case "clear":
      return initialState;
  }
}

function withQuestions(s: State, f: (qs: Question[]) => Question[]): State {
  return s.result ? { ...s, result: { ...s.result, questions: f(s.result.questions) } } : s;
}

/** What is saved to localStorage (H5: only in this browser, never on the server). */
export function draftOf(s: State): Partial<State> {
  const { text, mask, result, editingRequest, tone, hiddenQuestionItemIds, projectTypeChoice } = s;
  const { replyText } = s;
  return {
    text,
    mask,
    result,
    editingRequest,
    tone,
    hiddenQuestionItemIds,
    projectTypeChoice,
    replyText,
  };
}
