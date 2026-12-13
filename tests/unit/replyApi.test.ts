import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/reply/route";

let ipCounter = 0;
const req = (body: unknown) =>
  new Request("http://localhost/api/reply", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.1.0.${++ipCounter}` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const OPEN = [
  { id: "b", decisionKey: "budget", statement: "Budget is approximate" },
  { id: "s", decisionKey: "sign_off", statement: "Sign-off: not stated" },
];

afterEach(() => vi.restoreAllMocks());

describe("POST /api/reply", () => {
  it("returns checked answers (rules only without a model key), no-store", async () => {
    const res = await POST(
      req({ reply: "1. Budget is ₹30,000, fixed.", open: OPEN, questionItemIds: ["b", "s"] }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      mode: "rules_only",
      answers: [expect.objectContaining({ itemId: "b", label: "confirmed" })],
    });
  });

  it("masks contact details in the reply when asked", async () => {
    const res = await POST(
      req({
        reply: "1. Budget ₹30,000, call 98765 43210",
        mask: true,
        open: OPEN,
        questionItemIds: ["b"],
      }),
    );
    const { answers } = await res.json();
    expect(answers[0].quote).toBe("Budget ₹30,000, call [phone]");
  });

  it("rejects bad bodies and never logs the reply text", async () => {
    const logs = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = async (body: unknown) => (await (await POST(req(body))).json()).error;
    expect(await err({ reply: "   ", open: [], questionItemIds: [] })).toBe("invalid_body");
    expect(await err({ reply: "x".repeat(10001), open: [], questionItemIds: [] })).toBe(
      "invalid_body",
    );
    expect(await err("{nope")).toBe("invalid_body");
    await POST(req({ reply: "1. SECRET-ZEBRA budget ₹9", open: OPEN, questionItemIds: ["b"] }));
    expect(logs.mock.calls.map((c) => String(c[0])).join("\n")).not.toContain("ZEBRA");
  });
});
