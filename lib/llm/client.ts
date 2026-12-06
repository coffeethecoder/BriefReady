import type { ProposeFn } from "@/lib/pipeline";
import { log } from "@/lib/server/log";
import { SYSTEM_PROMPT, userMessage } from "./prompt";
import { parseModelOutput } from "./schema";

const OPENROUTER = "https://openrouter.ai/api/v1";

/**
 * Optional model step over any OpenAI-compatible chat API (OpenRouter, or Gemini's
 * https://generativelanguage.googleapis.com/v1beta/openai). Off unless LLM_API_KEY and LLM_MODEL
 * are set. Returns null on any failure, which gives the rules-only result (H8).
 *
 * Guards (per server instance):
 * - LLM_TIMEOUT_MS (default 5 s): past this the user gets the rules result, no waiting.
 * - LLM_MAX_PER_MIN (default 10): calls above this skip the model, so one busy minute can't
 *   burn the free-tier quota.
 * - After 3 failures in a row the model is skipped for 60 s, so an outage doesn't add the
 *   timeout to every request.
 */
export function modelFromEnv(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): ProposeFn | null {
  const apiKey = env.LLM_API_KEY;
  const model = env.LLM_MODEL;
  if (!apiKey || !model) return null;
  const url = `${(env.LLM_BASE_URL || OPENROUTER).replace(/\/+$/, "")}/chat/completions`;
  const timeoutMs = Number(env.LLM_TIMEOUT_MS) || 5000;
  const maxPerMin = Number(env.LLM_MAX_PER_MIN) || 10;
  let recent: number[] = [];
  let failures = 0;
  let pausedUntil = 0;

  const call = async (displayText: string) => {
    const started = Date.now();
    const deadline = started + timeoutMs;
    // H5: never log the prompt, request or reply; only timing, outcome and counts.
    const done = (errorCode?: string, itemCount?: number) =>
      log({ route: "llm", ms: Date.now() - started, errorCode, itemCount });

    // Spec §7.3: one retry on an invalid reply, only if ≥ 6 s remain.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0 && deadline - Date.now() < 6000) break;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), deadline - Date.now());
      try {
        const res = await fetchImpl(url, {
          method: "POST",
          signal: ctrl.signal,
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            temperature: 0,
            max_tokens: 4000,
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: userMessage(displayText) },
            ],
          }),
        });
        if (!res.ok) {
          done(`http_${res.status}`);
          return null;
        }
        const body = await res.text();
        if (body.length > MAX_REPLY_CHARS) continue; // oversized reply: treat as invalid
        const data = JSON.parse(body) as { choices?: { message?: { content?: unknown } }[] };
        const content = data.choices?.[0]?.message?.content;
        const out = typeof content === "string" ? parseModelOutput(content) : null;
        if (out) {
          done(undefined, out.items.length);
          return out;
        }
      } catch (e) {
        if (e instanceof SyntaxError) continue; // reply wasn't JSON: invalid, may retry
        done(ctrl.signal.aborted ? "timeout" : e instanceof Error ? e.name : "unknown");
        return null;
      } finally {
        clearTimeout(timer);
      }
    }
    done("invalid_output");
    return null;
  };

  return async (displayText) => {
    const now = Date.now();
    if (now < pausedUntil) return skip("paused");
    recent = recent.filter((t) => now - t < 60_000);
    if (recent.length >= maxPerMin) return skip("over_quota");
    recent.push(now);
    const out = await call(displayText);
    if (out) failures = 0;
    else if (++failures >= 3) {
      failures = 0;
      pausedUntil = Date.now() + 60_000;
    }
    return out;
  };
}

const MAX_REPLY_CHARS = 200_000;
const skip = (errorCode: string) => {
  log({ route: "llm", ms: 0, errorCode });
  return null;
};
