import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/pipeline";
import { parseDraft } from "@/state/draft";
import { draftOf, initialState } from "@/state/store";

const TEXT = "Need a website with 5 pages. Should look modern. Budget around 25k.";

async function savedDraft() {
  const r = await analyze(TEXT, { propose: null });
  if (!r.ok) throw new Error("analysis failed");
  return draftOf({ ...initialState, text: TEXT, result: r.result, status: "done" });
}

describe("parseDraft", () => {
  it("restores a draft the app saved", async () => {
    const draft = await savedDraft();
    expect(parseDraft(JSON.stringify(draft))).toEqual(draft);
  });

  it("rejects missing, corrupt and wrongly shaped drafts", async () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("{not json")).toBeNull();
    expect(parseDraft("[]")).toBeNull();
    expect(parseDraft(JSON.stringify({ text: 5 }))).toBeNull();
    const draft = await savedDraft();
    expect(
      parseDraft(JSON.stringify({ ...draft, result: { ...draft.result, items: "x" } })),
    ).toBeNull();
    expect(
      parseDraft(JSON.stringify({ ...draft, result: { ...draft.result, version: 2 } })),
    ).toBeNull();
  });

  it("rejects a draft whose highlight points outside its text", async () => {
    const draft = await savedDraft();
    const items = draft.result!.items.map((i) =>
      i.span ? { ...i, span: { start: 0, end: 9999 } } : i,
    );
    expect(parseDraft(JSON.stringify({ ...draft, result: { ...draft.result, items } }))).toBeNull();
  });
});
