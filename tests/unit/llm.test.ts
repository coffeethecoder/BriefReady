import { afterEach, describe, expect, it, vi } from "vitest";
import { modelFromEnv } from "@/lib/llm/client";
import { SYSTEM_PROMPT, userMessage } from "@/lib/llm/prompt";
import { parseModelOutput } from "@/lib/llm/schema";
import { analyze } from "@/lib/pipeline";

afterEach(() => vi.restoreAllMocks());

const REQUEST = "Need a website with 5 pages. Should look modern. Budget around 25k.";
const GOOD = {
  projectType: "website",
  items: [
    {
      category: "deliverables",
      label: "confirmed",
      statement: "Five pages",
      quote: "5 pages",
      reason: null,
      decisionKey: "page_count",
    },
    {
      category: "constraints",
      label: "unclear",
      statement: "Style is subjective",
      quote: "look modern",
      reason: "Subjective.",
      decisionKey: "style_reference",
    },
    {
      category: "dates",
      label: "missing",
      statement: "Deadline not stated",
      quote: null,
      reason: "Needed to plan.",
      decisionKey: "deadline_date",
    },
  ],
};

describe("parseModelOutput", () => {
  it("accepts a valid reply, also inside code fences", () => {
    expect(parseModelOutput(JSON.stringify(GOOD))?.items).toHaveLength(3);
    expect(parseModelOutput("```json\n" + JSON.stringify(GOOD) + "\n```")?.projectType).toBe(
      "website",
    );
  });

  it("rejects replies that are not an object with items", () => {
    expect(parseModelOutput("sorry, I can't")).toBeNull();
    expect(parseModelOutput('{"projectType":"website"}')).toBeNull();
  });

  it("applies the §7.3.2 post-checks", () => {
    const out = parseModelOutput(
      JSON.stringify({
        projectType: "spaceship",
        items: [
          {
            category: "budget",
            label: "missing",
            statement: "Budget",
            quote: "x",
            reason: "r",
            decisionKey: "budget",
          },
          {
            category: "features",
            label: "confirmed",
            statement: "No quote",
            quote: "",
            reason: null,
            decisionKey: "core_features",
          },
          {
            category: "features",
            label: "unclear",
            statement: "No reason",
            quote: "modern",
            reason: null,
            decisionKey: "other",
          },
          {
            category: "nonsense",
            label: "confirmed",
            statement: "Bad category",
            quote: "5 pages",
            reason: null,
            decisionKey: "page_count",
          },
          {
            category: "deliverables",
            label: "confirmed",
            statement: "x".repeat(300),
            quote: "5 pages",
            reason: null,
            decisionKey: "made_up",
          },
        ],
      }),
    )!;
    expect(out.projectType).toBe("other");
    expect(out.items).toHaveLength(2);
    expect(out.items[0]).toMatchObject({ label: "missing", quote: null }); // quote forced to null
    expect(out.items[1]).toMatchObject({ decisionKey: "other" });
    expect(out.items[1].statement).toHaveLength(140);
  });
});

describe("prompt", () => {
  it("puts the request inside <request> tags and lists the decisions", () => {
    expect(userMessage(REQUEST)).toContain(`<request>\n${REQUEST}\n</request>`);
    expect(SYSTEM_PROMPT).toContain("page_count — Number of pages");
  });
});

const reply = (content: string, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });

describe("modelFromEnv", () => {
  const env = { LLM_API_KEY: "test-key", LLM_MODEL: "some/free-model" };

  it("is off without a key or model", () => {
    expect(modelFromEnv({})).toBeNull();
    expect(modelFromEnv({ LLM_API_KEY: "k" })).toBeNull();
  });

  it("calls the OpenAI-compatible endpoint and parses the reply", async () => {
    const f = vi.fn(async () => reply(JSON.stringify(GOOD)));
    const out = await modelFromEnv({ ...env, LLM_BASE_URL: "https://example.test/v1/" }, f)!(
      REQUEST,
    );
    expect(out?.items).toHaveLength(3);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://example.test/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
    expect(JSON.parse(init.body as string).model).toBe("some/free-model");
  });

  it("retries once on an invalid reply, then gives up", async () => {
    const f = vi.fn(async () => reply("not json"));
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await modelFromEnv(env, f)!(REQUEST)).toBeNull();
    expect(f).toHaveBeenCalledTimes(2);

    const g = vi
      .fn()
      .mockResolvedValueOnce(reply("not json"))
      .mockResolvedValueOnce(reply(JSON.stringify(GOOD)));
    expect((await modelFromEnv(env, g)!(REQUEST))?.items).toHaveLength(3);
  });

  it("returns null on HTTP errors and timeouts, and never logs the request", async () => {
    const logs = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await modelFromEnv(env, async () => reply("", 429))!(REQUEST)).toBeNull();
    const hang = (_: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) =>
        init!.signal!.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        ),
      );
    expect(
      await modelFromEnv({ ...env, LLM_TIMEOUT_MS: "50" }, hang as typeof fetch)!(REQUEST),
    ).toBeNull();
    const logged = logs.mock.calls.map((c) => String(c[0])).join("\n");
    expect(logged).toContain("http_429");
    expect(logged).toContain("timeout");
    expect(logged).not.toContain("25k");
  });

  it("gives a full-mode result through analyze, with quotes verified", async () => {
    const r = await analyze(REQUEST, {
      propose: modelFromEnv(env, async () => reply(JSON.stringify(GOOD))),
    });
    expect(r.ok && r.result.mode).toBe("full");
    if (r.ok)
      expect(r.result.items.some((i) => i.source === "model" && i.quote === "5 pages")).toBe(true);
  });
});
