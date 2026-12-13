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

describe("URL references", () => {
  it('flags "like https://…" as a reference product', () => {
    expect(
      find("Make it like https://www.zomato.com but smaller", "like https://www.zomato.com"),
    ).toMatchObject({
      kind: "reference_product",
      label: "unclear",
    });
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
    expect(find("We have 25k for it", "25k")?.reason).toBe("Currency not stated.");
    expect(find("Budget 50 thousand only", "50 thousand")?.reason).toBe("Currency not stated.");
  });

  it("Indian amounts: lakh, L, crore and hazaar mean rupees; currency after the number counts", () => {
    for (const [t, term] of [
      ["We have 2 lakh for it", "2 lakh"],
      ["Budget 1.5L is fine", "1.5L"],
      ["Total 1 crore", "1 crore"],
      ["Budget 50 hazaar", "50 hazaar"],
      ["budget 15000 rupees", "15000 rupees"],
      ["Fees ₹1,50,000/- all inclusive", "₹1,50,000/-"],
      ["Pay 25,000/- on signing", "25,000/-"],
    ])
      expect(find(t, term)).toMatchObject({
        kind: "money",
        label: "confirmed",
        decisionKey: "budget",
      });
  });

  it("a range is not a fixed amount", () => {
    expect(find("Budget is 2-3 lakhs", "2-3 lakhs")).toMatchObject({
      label: "unclear",
      reason: "A range, not a fixed amount.",
    });
    expect(find("₹40 to 60k", "₹40 to 60k")?.reason).toBe("A range, not a fixed amount.");
  });

  it("ranges with two currency signs, and upper limits, are not fixed amounts", () => {
    expect(find("Budget ₹60,000 to ₹70,000.", "₹60,000 to ₹70,000")?.reason).toBe(
      "A range, not a fixed amount.",
    );
    expect(find("Budget 4 lakh tak", "4 lakh")?.reason).toBe("Approximate amount.");
    expect(find("make it 40k max", "40k")?.label).toBe("unclear");
  });

  it("bare numbers, dates and units like litres are not money", () => {
    const money = (t: string) =>
      rules(t)
        .filter((h) => h.kind === "money")
        .map((h) => h.term);
    expect(money("We need 5 pages by 2026-12-20, 3 levels, 5 litres")).toEqual([]);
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

  it("Indian festivals and Hinglish deadline words are unclear dates", () => {
    for (const [t, term] of [
      ["Website chahiye Diwali se pehle", "Diwali se pehle"],
      ["Launch by Ganesh Chaturthi please", "by Ganesh Chaturthi"],
      ["Need it Holi tak", "Holi tak"],
      ["Before Raksha Bandhan", "Before Raksha Bandhan"],
      ["During wedding season", "wedding season"],
    ])
      expect(find(t, term)).toMatchObject({ kind: "festival", label: "unclear" });
    for (const [t, term] of [
      ["Logo kal tak chahiye", "kal tak"],
      ["jaldi se jaldi bana do", "jaldi se jaldi"],
      ["Achha sa design chahiye", "Achha sa"],
      ["Shayad app bhi chahiye", "Shayad"],
      ["Aap dekh lo hosting", "Aap dekh lo"],
    ])
      expect(find(t, term)).toMatchObject({ label: "unclear" });
  });

  it("a month and year without a day is not an exact date", () => {
    const h = rules("Launch in April 2027 please").find((x) => x.kind === "date");
    expect(h).toMatchObject({ label: "unclear", reason: "Day not stated." });
    expect(find("Before Valentine's Day", "Before Valentine's Day")?.kind).toBe("festival");
  });

  it("ignores WhatsApp export timestamps but keeps real dates on the same line", () => {
    const t = "[10:42 am, 3/12/2026] Ritu: live by 20 January 2027 please";
    const dates = rules(t)
      .filter((h) => h.kind === "date")
      .map((h) => quote(t, h));
    expect(dates).toEqual(["20 January 2027"]);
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
