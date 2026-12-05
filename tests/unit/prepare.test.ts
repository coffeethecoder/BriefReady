import { describe, expect, it } from "vitest";
import { maskContacts, normalise, prepare, splitSentences, toSpan } from "@/lib/pipeline/prepare";
import { SAMPLES } from "@/lib/data/samples";

/** Find `needle` (normalised) in `haystack` and return the original slice it maps to. */
function findOriginal(haystack: string, needle: string): string | null {
  const n = normalise(haystack);
  const q = normalise(needle).text;
  const at = n.text.indexOf(q);
  if (at < 0) return null;
  const span = toSpan(n, at, at + q.length);
  return haystack.slice(span.start, span.end);
}

describe("normalise", () => {
  it("lowercases, straightens quotes, unifies dashes, collapses whitespace", () => {
    expect(normalise("I CAN’T  \t\n wait “now” – ok—go").text).toBe(`i can't wait "now" - ok-go`);
  });

  it("expands … to ... via NFKC", () => {
    expect(normalise("wait…").text).toBe("wait...");
  });

  it("keeps one map entry per normalised char", () => {
    const n = normalise("A…  B");
    expect(n.starts).toHaveLength(n.text.length);
    expect(n.ends).toHaveLength(n.text.length);
  });

  it("maps a match back to the original text, curly vs straight quotes", () => {
    const text = "Hi! I’ll   send the PHOTOS, can you write the text?";
    expect(findOriginal(text, "I'll send the photos")).toBe("I’ll   send the PHOTOS");
  });

  it("maps correctly after emoji (surrogate pairs) and ellipsis", () => {
    const text = "🎂🎂 Need it… before Diwali";
    expect(findOriginal(text, "before diwali")).toBe("before Diwali");
    expect(findOriginal(text, "need it...")).toBe("Need it…");
  });

  it("maps em dash back to the original", () => {
    expect(findOriginal("5 pages — Home, Menu", "5 pages - home")).toBe("5 pages — Home");
  });
});

describe("maskContacts", () => {
  it("masks emails and phone numbers", () => {
    expect(maskContacts("Mail priya.k@example.co.in or call +91 98765 43210 today")).toBe(
      "Mail [email] or call [phone] today",
    );
  });

  it("leaves short numbers alone", () => {
    const t = "5 pages, budget 25k, by 15 Jan 2027, ref 12345 678";
    expect(maskContacts(t)).toBe(t);
  });
});

describe("splitSentences", () => {
  it("splits on . ? ! and newlines with exact offsets", () => {
    const text = "Hi! Need a site.\nBudget 2.5 lakh?  Thanks";
    const s = splitSentences(text);
    expect(s.map((x) => x.text)).toEqual(["Hi!", "Need a site.", "Budget 2.5 lakh?", "Thanks"]);
    for (const x of s) expect(text.slice(x.start, x.end)).toBe(x.text);
  });

  it("keeps offsets exact on every sample", () => {
    for (const { text } of SAMPLES) {
      for (const x of splitSentences(text)) expect(text.slice(x.start, x.end)).toBe(x.text);
    }
  });
});

describe("prepare", () => {
  it("rejects too short and too long input after trimming", () => {
    expect(prepare("   short request    ")).toEqual({ ok: false, error: "too_short" });
    expect(prepare("x".repeat(31), { maxChars: 30 })).toEqual({ ok: false, error: "too_long" });
  });

  it("trims and returns sentences", () => {
    const r = prepare("  Build a modern website quickly.  ");
    expect(r).toMatchObject({
      ok: true,
      displayText: "Build a modern website quickly.",
      masked: false,
    });
  });

  it("masked text becomes displayText", () => {
    const r = prepare("Need a logo. Email me at a@b.com or 9876543210.", { mask: true });
    expect(r.ok && r.displayText).toBe("Need a logo. Email me at [email] or [phone].");
  });
});
