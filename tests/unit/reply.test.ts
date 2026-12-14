import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/pipeline";
import { applyReply } from "@/lib/pipeline/applyReply";
import { derive } from "@/lib/pipeline/derive";
import { numberedProposals, openPoints, ruleProposals, verifyReply } from "@/lib/pipeline/reply";

const NOW = new Date("2026-12-12T10:00:00+05:30");
const BAKERY =
  "Hi! I run a small bakery in Pune. Need a website with 5 pages - Home, Menu, About, Gallery, Contact. Should have online ordering if possible and look clean and modern. I'll send the photos, can you write the text? Need it before Diwali. Budget around 25k.";

async function bakery() {
  const r = await analyze(BAKERY, { propose: null, now: NOW });
  if (!r.ok) throw new Error("analysis failed");
  return r.result;
}

describe("numberedProposals", () => {
  it("maps numbered answer lines to the questions in order", () => {
    const reply = "Hi!\n1. Budget is ₹30,000, fixed.\n2) Yes please\nQ3: by 20 Jan\n  4 - \nthanks";
    expect(numberedProposals(reply, ["a", "b", "c", "d"])).toEqual([
      { itemId: "a", quote: "Budget is ₹30,000, fixed." },
      { itemId: "b", quote: "Yes please" },
      { itemId: "c", quote: "by 20 Jan" },
    ]);
    expect(numberedProposals("9. too far", ["a"])).toEqual([]);
  });

  it("splits numbered answers written on one line, in sequence only", () => {
    expect(
      numberedProposals("1. Budget is ₹1,80,000 fixed. 2. Launch by 25 October 2027.", ["a", "b"]),
    ).toEqual([
      { itemId: "a", quote: "Budget is ₹1,80,000 fixed." },
      { itemId: "b", quote: "Launch by 25 October 2027." },
    ]);
    // "5." isn't the next number after 1, so it stays inside answer 1.
    expect(numberedProposals("1. Start on day 5. Thanks", ["a", "b", "c", "d", "e"])).toEqual([
      { itemId: "a", quote: "Start on day 5. Thanks" },
    ]);
  });
});

describe("verifyReply", () => {
  const open = [
    { id: "budget", decisionKey: "budget" },
    { id: "deadline", decisionKey: "deadline_date" },
  ];

  it("keeps only quotes found in the reply, for open points, first proposal wins", () => {
    const reply = "Budget is ₹30,000, fixed. Launch by 20 January 2027.";
    const answers = verifyReply(
      reply,
      open,
      [
        { itemId: "budget", quote: "Budget is ₹30,000, fixed." },
        { itemId: "budget", quote: "Launch by 20 January 2027." }, // second for same point: ignored
        { itemId: "deadline", quote: "Launch by 1 March" }, // not in the reply: dropped
        { itemId: "nope", quote: "Budget" }, // not an open point: dropped
      ],
      NOW,
    );
    expect(answers).toEqual([
      expect.objectContaining({
        itemId: "budget",
        label: "confirmed",
        quote: "Budget is ₹30,000, fixed.",
      }),
    ]);
  });

  it("keeps a vague answer unclear (hard rule 3)", () => {
    const [a] = verifyReply(
      "We can do roughly 30k, maybe more.",
      open,
      [{ itemId: "budget", quote: "We can do roughly 30k, maybe more." }],
      NOW,
    );
    expect(a.label).toBe("unclear");
    expect(a.vagueTerms.length).toBeGreaterThan(0);
    expect(a.reason).toMatch(/still vague/);
  });

  it("finds answers with the rules engine when the reply isn't numbered", () => {
    const reply = "Thanks! The budget is ₹30,000. We need it live by 20 January 2027.";
    const answers = verifyReply(reply, open, ruleProposals(reply, open, NOW), NOW);
    expect(answers.map((a) => [a.itemId, a.label])).toEqual(
      expect.arrayContaining([
        ["budget", "confirmed"],
        ["deadline", "confirmed"],
      ]),
    );
  });
});

describe("ruleProposals", () => {
  it("never matches through the catch-all 'other' decision", () => {
    const open = [{ id: "small", decisionKey: "other" }];
    expect(ruleProposals("Not sure yet, maybe later.", open, NOW)).toEqual([]);
  });
});

describe("client reply, end to end (rules only)", () => {
  it("moves answered points to Confirmed, fills the brief and drops their questions", async () => {
    const result = await bakery();
    const questionItemIds = result.questions.map((q) => q.itemId);
    const budgetQ = questionItemIds.findIndex(
      (id) => result.items.find((i) => i.id === id)?.decisionKey === "budget",
    );
    expect(budgetQ).toBeGreaterThanOrEqual(0);

    const reply = `${budgetQ + 1}. Budget is ₹30,000, fixed.`;
    const open = openPoints(result.items).map(({ id, decisionKey }) => ({ id, decisionKey }));
    const answers = verifyReply(reply, open, numberedProposals(reply, questionItemIds), NOW);
    const after = derive(
      { ...result, items: applyReply(result.items, answers) },
      { tone: "friendly" },
    );

    const budget = after.items.find((i) => i.decisionKey === "budget")!;
    expect(budget).toMatchObject({
      label: "confirmed",
      statement: "Budget is ₹30,000, fixed.",
      reply: { quote: "Budget is ₹30,000, fixed." },
    });
    const field = after.brief.flatMap((s) => s.fields).find((f) => f.label === "Budget")!;
    expect(field.value).toBe("Budget is ₹30,000, fixed.");
    expect(after.questions.some((q) => q.itemId === budget.id)).toBe(false);
    // Nothing else changed label.
    expect(after.items.filter((i) => i.reply)).toHaveLength(1);
  });
});
