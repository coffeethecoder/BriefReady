import { describe, expect, it } from "vitest";
import { DECISIONS, decisionsFor } from "@/lib/data/decisions";
import { LEXICON } from "@/lib/data/lexicon";
import { QUESTION_TEMPLATES, fallbackTemplate } from "@/lib/data/questionTemplates";
import { SAMPLES } from "@/lib/data/samples";
import type { ProjectType } from "@/lib/types";

const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);
const TYPES: ProjectType[] = ["website", "mobile_app", "branding_design", "content_marketing"];

describe("decisions", () => {
  it("has unique keys", () => expect(dupes(DECISIONS.map((d) => d.key))).toEqual([]));

  it("every decision has a reason and hints", () => {
    for (const d of DECISIONS) {
      expect(d.reason, d.key).not.toBe("");
      expect(d.hints.length, d.key).toBeGreaterThan(0);
    }
  });

  it("each project type gets the 7 common decisions plus its own", () => {
    for (const t of TYPES) expect(decisionsFor(t).length).toBeGreaterThan(7);
    expect(decisionsFor("other")).toHaveLength(7);
  });

  it("matches spec §11 counts per project type", () => {
    expect(decisionsFor("website")).toHaveLength(7 + 10);
    expect(decisionsFor("mobile_app")).toHaveLength(7 + 8);
    expect(decisionsFor("branding_design")).toHaveLength(7 + 7);
    expect(decisionsFor("content_marketing")).toHaveLength(7 + 8);
  });
});

describe("lexicon", () => {
  it("has unique terms", () => expect(dupes(LEXICON.map((e) => e.term))).toEqual([]));

  it("terms are lowercase and trimmed", () => {
    for (const { term } of LEXICON) expect(term).toBe(term.toLowerCase().trim());
  });

  it("only around/about/~ are near-number-only", () => {
    const near = LEXICON.filter((e) => e.nearNumberOnly).map((e) => e.term);
    expect(near.sort()).toEqual(["about", "around", "~"]);
  });

  it("every questionKey has a template", () => {
    for (const e of LEXICON) expect(QUESTION_TEMPLATES[e.questionKey], e.questionKey).toBeDefined();
  });
});

describe("question templates", () => {
  it("vague and reference templates insert the quote in both tones", () => {
    for (const [key, t] of Object.entries(QUESTION_TEMPLATES)) {
      if (!key.startsWith("vague:") && key !== "reference_product") continue;
      expect(t.friendly, key).toContain("{quote}");
      expect(t.formal, key).toContain("{quote}");
    }
  });

  it("formal variants start with 'Could you please'", () => {
    for (const [key, t] of Object.entries(QUESTION_TEMPLATES)) {
      expect(t.formal.startsWith("Could you please"), key).toBe(true);
    }
  });

  it("decision-keyed templates refer to real decisions", () => {
    const keys = new Set(DECISIONS.map((d) => d.key));
    for (const key of Object.keys(QUESTION_TEMPLATES)) {
      if (key.startsWith("vague:") || key === "reference_product") continue;
      expect(keys.has(key), key).toBe(true);
    }
  });

  it("fallback is built from the label", () => {
    expect(fallbackTemplate("Final file formats").friendly).toBe(
      "Could you confirm the final file formats?",
    );
  });
});

describe("samples", () => {
  it("have unique ids and valid lengths", () => {
    expect(dupes(SAMPLES.map((s) => s.id))).toEqual([]);
    for (const s of SAMPLES) {
      expect(s.text.length, s.id).toBeGreaterThanOrEqual(20);
      expect(s.text.length, s.id).toBeLessThanOrEqual(10000);
    }
  });
});

describe("question templates", () => {
  it("every decision has its own question, so the generic fallback is never used", () => {
    const missing = DECISIONS.map((d) => d.key).filter((k) => !QUESTION_TEMPLATES[k]);
    expect(missing).toEqual([]);
    for (const k of DECISIONS.map((d) => d.key)) {
      const t = QUESTION_TEMPLATES[k];
      expect(t.friendly.includes("?") && t.formal.includes("?")).toBe(true); // a real question
    }
  });
});
