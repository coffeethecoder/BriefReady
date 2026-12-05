import { describe, expect, it } from "vitest";
import { runRules, type RuleHit } from "@/lib/pipeline/rules";
import { classifyProjectType } from "@/lib/pipeline/projectType";
import { LEXICON } from "@/lib/data/lexicon";
import { SAMPLES } from "@/lib/data/samples";

const REF = new Date("2026-12-05T12:00:00");
const rules = (t: string) => runRules(t, REF);
const quote = (t: string, h: RuleHit) => t.slice(h.span.start, h.span.end);
const find = (t: string, q: string) => rules(t).find((h) => quote(t, h) === q);

describe("vague terms", () => {
  it("flags one example of every lexicon kind", () => {
    const examples: Record<string, string> = {
      time: "Need it ASAP please",
      "time-relative": "Can start next week",
      style: "Make it look modern",
      usability: "Must be user-friendly",
      "tech-vague": "Should be scalable",
      quantity: "Add several sections",
      hedge: "Online ordering if possible",
      "scope-wide": "Want everything included",
      budget: "Looking for something affordable",
      responsibility: "You decide the colours",
    };
    for (const [kind, text] of Object.entries(examples)) {
      expect(
        rules(text).some((h) => h.kind === kind && h.label === "unclear"),
        kind,
      ).toBe(true);
    }
    expect(new Set(LEXICON.map((e) => e.kind)).size).toBe(Object.keys(examples).length);
  });

  it("respects word boundaries", () => {
    expect(rules("The simplest option is fine for us")).toHaveLength(0);
    expect(find("Make it simple", "simple")?.kind).toBe("style");
  });

  it("is case-insensitive and maps spans back through curly quotes and spacing", () => {
    const t = "It’s got to be USER   FRIENDLY";
    expect(rules(t).map((h) => quote(t, h))).toEqual(["USER   FRIENDLY"]);
  });

  it("longest match wins on overlap", () => {
    const t = "Needs fast loading pages";
    expect(rules(t).map((h) => quote(t, h))).toEqual(["fast loading"]);
  });

  it("flags around/about only near a number", () => {
    expect(rules("Tell me about your process")).toHaveLength(0);
    expect(find("We have about 20 products to list", "about")).toBeDefined();
  });
});

describe("reference products", () => {
  it('flags "like Uber"', () => {
    const h = find("We need an app like Uber for laundry", "like Uber");
    expect(h).toMatchObject({ kind: "reference_product", label: "unclear" });
  });
});

describe("money", () => {
  it("exact amount with currency is confirmed", () => {
    expect(find("Budget is ₹25,000 total", "₹25,000")).toMatchObject({
      label: "confirmed",
      decisionKey: "budget",
    });
    expect(find("We can pay Rs. 40k", "Rs. 40k")?.label).toBe("confirmed");
  });

  it("approximate amount is unclear and swallows the vague word", () => {
    const t = "Budget around 25k for this";
    const hits = rules(t);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ kind: "money", label: "unclear" });
    expect(hits[0].reason).toContain("Approximate");
    expect(hits[0].reason).toContain("Currency not stated");
  });

  it("amount without currency is unclear", () => {
    expect(find("We have 2 lakh for it", "2 lakh")?.reason).toBe("Currency not stated.");
  });

  it('does not read "hours 5" as rupees', () => {
    expect(rules("Work hours 5 days a week").some((h) => h.kind === "money")).toBe(false);
  });
});

describe("counts", () => {
  it("are confirmed with the matching decision", () => {
    expect(find("Need 5 pages total", "5 pages")).toMatchObject({
      label: "confirmed",
      decisionKey: "page_count",
      category: "deliverables",
    });
    expect(find("3 options please", "3 options")?.decisionKey).toBe("concept_count");
    expect(find("two rounds of changes", "two rounds")?.decisionKey).toBe("revision_rounds");
  });

  it("approximate counts are unclear", () => {
    expect(find("Around 12 posts a month", "12 posts")).toMatchObject({
      label: "unclear",
      decisionKey: "content_quantity",
    });
  });
});

describe("dates", () => {
  it("absolute date with year is confirmed", () => {
    expect(find("Final files by 15 Jan 2027.", "15 Jan 2027")).toMatchObject({
      label: "confirmed",
      decisionKey: "deadline_date",
    });
  });

  it("absolute date without year is unclear", () => {
    expect(find("Need it by 20 March", "20 March")?.reason).toBe("Year not stated.");
  });

  it("relative dates are unclear", () => {
    for (const [t, q] of [
      ["Ready next month", "next month"],
      ["Done within 10 days", "within 10 days"],
      ["Launch by Friday", "Friday"],
    ]) {
      expect(find(t, q)?.label, q).toBe("unclear");
    }
  });

  it("festival words are unclear", () => {
    expect(find("Need it before Diwali", "before Diwali")).toMatchObject({
      kind: "festival",
      label: "unclear",
    });
  });

  it("frequencies and bare times are not dates", () => {
    expect(rules("12 posts a month").some((h) => h.kind === "date")).toBe(false);
    expect(rules("Call me at 10:00 AM").some((h) => h.kind === "date")).toBe(false);
  });
});

describe("samples", () => {
  it("bakery: key phrases flagged", () => {
    const t = SAMPLES.find((s) => s.id === "bakery-website")!.text;
    const q = rules(t).map((h) => [quote(t, h), h.label]);
    expect(q).toEqual(
      expect.arrayContaining([
        ["5 pages", "confirmed"],
        ["if possible", "unclear"],
        ["clean", "unclear"],
        ["modern", "unclear"],
        ["before Diwali", "unclear"],
        ["25k", "unclear"],
      ]),
    );
  });

  it("every hit's span is inside the text", () => {
    for (const { text } of SAMPLES) {
      for (const h of rules(text)) {
        expect(h.span.start).toBeGreaterThanOrEqual(0);
        expect(h.span.end).toBeLessThanOrEqual(text.length);
        expect(h.span.end).toBeGreaterThan(h.span.start);
      }
    }
  });
});

describe("classifyProjectType", () => {
  it("classifies each type", () => {
    expect(classifyProjectType("Need a website for my bakery")).toBe("website");
    expect(classifyProjectType("Android and iOS app for laundry")).toBe("mobile_app");
    expect(classifyProjectType("Logo and business cards for my brand")).toBe("branding_design");
    expect(classifyProjectType("12 Instagram posts and captions")).toBe("content_marketing");
  });

  it('"web app" counts as a website', () => {
    expect(classifyProjectType("We need a web app for bookings")).toBe("website");
  });

  it("tie or nothing is other", () => {
    expect(classifyProjectType("Help me with a project please")).toBe("other");
    expect(classifyProjectType("A website and an app")).toBe("other");
  });

  it("matches the samples", () => {
    for (const s of SAMPLES) expect(classifyProjectType(s.text), s.id).toBe(s.projectType);
  });
});
