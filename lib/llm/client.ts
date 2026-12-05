import type { ProposeFn } from "@/lib/pipeline";
import { log } from "@/lib/server/log";
import { SYSTEM_PROMPT, userMessage } from "./prompt";
import { parseModelOutput } from "./schema";

const OPENROUTER = "https://openrouter.ai/api/v1";

/**
 * Optional model step over any OpenAI-compatible chat API (OpenRouter, or Gemini's
 * https://generativelanguage.googleapis.com/v1beta/openai). Off unless LLM_API_KEY and LLM_MODEL
 * are set. Returns null on any failure, which gives the rules-only result (H8).
 */
export function modelFromEnv(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): ProposeFn | null {
  const apiKey = env.LLM_API_KEY;
  const model = env.LLM_MODEL;
  if (!apiKey || !model) return null;
  const url = `${(env.LLM_BASE_URL || OPENROUTER).replace(/\/+$/, "")}/chat/completions`;
  const timeoutMs = Number(env.LLM_TIMEOUT_MS) || 20000;

  return async (displayText) => {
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
        const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
        const content = data.choices?.[0]?.message?.content;
        const out = typeof content === "string" ? parseModelOutput(content) : null;
        if (out) {
          done(undefined, out.items.length);
          return out;
        }
      } catch (e) {
        done(ctrl.signal.aborted ? "timeout" : e instanceof Error ? e.name : "unknown");
        return null;
      } finally {
        clearTimeout(timer);
      }
    }
    done("invalid_output");
    return null;
  };
}
