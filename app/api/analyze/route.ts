import { z } from "zod";
import { proposeWith, sharedChat } from "@/lib/llm/client";
import { analyze } from "@/lib/pipeline";
import { log } from "@/lib/server/log";
import { checkRateLimit } from "@/lib/server/rateLimit";

export const maxDuration = 30;

const MAX_INPUT_CHARS = Number(process.env.MAX_INPUT_CHARS) || 10000;
const RATE_LIMIT_PER_MIN = Number(process.env.RATE_LIMIT_PER_MIN) || 10;

const Body = z.object({
  text: z.string(),
  mask: z.boolean().default(false),
  projectTypeOverride: z
    .enum(["website", "mobile_app", "branding_design", "content_marketing", "other"])
    .nullish(),
});

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export async function POST(request: Request) {
  const started = Date.now();
  const route = "/api/analyze";
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

  const rate = checkRateLimit(ip, RATE_LIMIT_PER_MIN);
  if (!rate.ok) {
    log({ route, status: 429, errorCode: "rate_limited" });
    return json({ error: "rate_limited", retryAfterSec: rate.retryAfterSec }, 429, {
      "Retry-After": String(rate.retryAfterSec),
    });
  }

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    log({ route, status: 400, errorCode: "invalid_body" });
    return json({ error: "invalid_body" }, 400);
  }

  try {
    const out = await analyze(parsed.data.text, {
      mask: parsed.data.mask,
      projectTypeOverride: parsed.data.projectTypeOverride,
      maxChars: MAX_INPUT_CHARS,
      propose: proposeWith(sharedChat()), // null unless a model key is configured → rules-only
    });
    if (!out.ok) {
      log({ route, status: 400, errorCode: out.error });
      return json({ error: out.error }, 400);
    }
    const { result } = out;
    log({
      route,
      status: 200,
      ms: Date.now() - started,
      mode: result.mode,
      itemCount: result.items.length,
    });
    return json(result, 200);
  } catch (e) {
    // Never include the request text (H5): log only the error class.
    log({ route, status: 500, errorCode: e instanceof Error ? e.name : "unknown" });
    return json({ error: "internal" }, 500);
  }
}
