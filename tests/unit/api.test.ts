import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/analyze/route";
import { analyze } from "@/lib/pipeline";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { SAMPLES } from "@/lib/data/samples";
import type { AnalysisResult } from "@/lib/types";

let ipCounter = 0;
const req = (body: unknown, ip = `10.0.0.${++ipCounter}`) =>
  new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const SECRET = "Call Priya on 98765 43210 about the SECRET-PROJECT-ZEBRA website, 5 pages.";

afterEach(() => vi.restoreAllMocks());

describe("POST /api/analyze", () => {
  it("returns a rules-only AnalysisResult with no-store", async () => {
    const res = await POST(req({ text: SAMPLES[1].text }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const r = (await res.json()) as AnalysisResult;
    expect(r).toMatchObject({ version: 1, mode: "rules_only", projectType: "website" });
    expect(r.items.length).toBeGreaterThan(0);
    expect(r.questions.length).toBeGreaterThan(0);
  });

  it("400 too_short / too_long / invalid_body", async () => {
    const err = async (body: unknown) => (await (await POST(req(body))).json()).error;
    expect(await err({ text: "too short" })).toBe("too_short");
    expect(await err({ text: "x".repeat(10001) })).toBe("too_long");
    expect(await err({ nope: true })).toBe("invalid_body");
    expect(await err("{not json")).toBe("invalid_body");
    expect(await err({ text: SAMPLES[0].text, projectTypeOverride: "spaceship" })).toBe(
      "invalid_body",
    );
  });

  it("honours mask and projectTypeOverride", async () => {
    const res = await POST(req({ text: SECRET, mask: true, projectTypeOverride: "mobile_app" }));
    const r = (await res.json()) as AnalysisResult;
    expect(r.displayText).toContain("[phone]");
    expect(r).toMatchObject({ masked: true, projectType: "mobile_app", projectTypeSource: "user" });
  });

  it("429 after the per-minute limit", async () => {
    const ip = "203.0.113.9";
    let last: Response | undefined;
    for (let i = 0; i < 11; i++) last = await POST(req({ text: SAMPLES[0].text }, ip));
    expect(last!.status).toBe(429);
    const body = await last!.json();
    expect(body.error).toBe("rate_limited");
    expect(body.retryAfterSec).toBeGreaterThan(0);
  });

  it("never logs request text (H5)", async () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    await POST(req({ text: SECRET }));
    await POST(req({ text: "short" }));
    expect(spy).toHaveBeenCalled();
    for (const call of spy.mock.calls) {
      const line = call.join(" ");
      expect(line).not.toContain("SECRET-PROJECT-ZEBRA");
      expect(line).not.toContain("98765");
    }
  });
});

describe("rate limiter", () => {
  it("frees slots after a minute", () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(checkRateLimit("k", 3, t).ok).toBe(true);
    expect(checkRateLimit("k", 3, t + 1000).ok).toBe(false);
    expect(checkRateLimit("k", 3, t + 60_001).ok).toBe(true);
  });
});

describe("analyze", () => {
  it("falls back to rules-only when the model step fails (H8)", async () => {
    const out = await analyze(SAMPLES[1].text, {
      propose: () => Promise.reject(new Error("boom")),
    });
    expect(out.ok && out.result.mode).toBe("rules_only");
  });

  it("uses the model when it returns items", async () => {
    const text = SAMPLES[3].text;
    const out = await analyze(text, {
      propose: async () => ({
        projectType: "branding_design",
        items: [
          {
            category: "deliverables",
            label: "confirmed",
            statement: "Logo for GreenLeaf",
            quote: "Need a logo for my startup GreenLeaf",
            reason: null,
            decisionKey: "design_deliverables",
          },
        ],
      }),
    });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.result).toMatchObject({ mode: "full", projectTypeSource: "model" });
    expect(out.result.items.find((i) => i.source === "model")?.label).toBe("confirmed");
  });
});
