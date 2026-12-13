import { z } from "zod";
import { sharedChat } from "@/lib/llm/client";
import { REPLY_SYSTEM_PROMPT, parseReplyOutput, replyUserMessage } from "@/lib/llm/reply";
import { maskContacts } from "@/lib/pipeline/prepare";
import { numberedProposals, ruleProposals, verifyReply } from "@/lib/pipeline/reply";
import { log } from "@/lib/server/log";
import { checkRateLimit } from "@/lib/server/rateLimit";

// Client-reply step: which open points does the client's reply answer? Stateless, like
// /api/analyze: nothing is stored and the reply text is never logged (H5).

export const maxDuration = 30;

const MAX_INPUT_CHARS = Number(process.env.MAX_INPUT_CHARS) || 10000;
const RATE_LIMIT_PER_MIN = Number(process.env.RATE_LIMIT_PER_MIN) || 10;

const Body = z.object({
  reply: z.string().trim().min(1).max(MAX_INPUT_CHARS),
  mask: z.boolean().default(false), // same "Mask contact details" switch as the request
  // Open (unclear / missing) points, and the item ids of the questions in the order they were copied.
  open: z
    .array(
      z.object({
        id: z.string().max(200),
        decisionKey: z.string().max(100),
        statement: z.string().max(300),
        question: z.string().max(500).optional(),
      }),
    )
    .max(80),
  questionItemIds: z.array(z.string().max(200)).max(20),
});

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export async function POST(request: Request) {
  const started = Date.now();
  const route = "/api/reply";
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
    const { open, questionItemIds } = parsed.data;
    const reply = parsed.data.mask ? maskContacts(parsed.data.reply) : parsed.data.reply;
    const chat = sharedChat();
    const model =
      chat && open.length
        ? await chat(REPLY_SYSTEM_PROMPT, replyUserMessage(open, reply), parseReplyOutput)
        : null;
    // Most reliable first: numbered answers, then the model, then the rules engine.
    const answers = verifyReply(reply, open, [
      ...numberedProposals(reply, questionItemIds),
      ...(model ?? []),
      ...ruleProposals(reply, open),
    ]);
    const mode = model ? "full" : "rules_only";
    log({ route, status: 200, ms: Date.now() - started, mode, itemCount: answers.length });
    return json({ answers, mode }, 200);
  } catch (e) {
    log({ route, status: 500, errorCode: e instanceof Error ? e.name : "unknown" });
    return json({ error: "internal" }, 500);
  }
}
