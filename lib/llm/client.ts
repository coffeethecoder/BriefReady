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
 * - LLM_FALLBACK_MODEL (optional): if the main model fails fast (busy, error, bad reply), a backup
 *   model gets the time left in the same budget before we fall back to rules. It uses the main
 *   key and URL unless LLM_FALLBACK_API_KEY / LLM_FALLBACK_BASE_URL are set.
 */
/** A guarded call to the chat model: parse returns the checked result, or null for an invalid reply. */
export type ChatFn = <T>(
  system: string,
  user: string,
  parse: (reply: string) => T | null,
) => Promise<T | null>;

export function modelFromEnv(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): ProposeFn | null {
  return proposeWith(chatFromEnv(env, fetchImpl));
}

/** The analysis step on top of a chat caller. */
export const proposeWith = (chat: ChatFn | null): ProposeFn | null =>
  chat && ((text) => chat(SYSTEM_PROMPT, userMessage(text), parseModelOutput));

// One caller per server instance, shared by every route, so the per-minute cap and the
// 3-failure pause count all model calls (a caller made per request would reset them).
let shared: ChatFn | null | undefined;
export const sharedChat = () => (shared === undefined ? (shared = chatFromEnv()) : shared);

export function chatFromEnv(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): ChatFn | null {
  const main = provider("llm", env.LLM_API_KEY, env.LLM_MODEL, env.LLM_BASE_URL);
  if (!main) return null;
  const backup = provider(
    "llm_backup",
    env.LLM_FALLBACK_API_KEY || env.LLM_API_KEY,
    env.LLM_FALLBACK_MODEL,
    env.LLM_FALLBACK_BASE_URL || env.LLM_BASE_URL,
  );
  const timeoutMs = Number(env.LLM_TIMEOUT_MS) || 5000;
  const maxPerMin = Number(env.LLM_MAX_PER_MIN) || 10;
  let recent: number[] = [];
  let failures = 0;
  let pausedUntil = 0;

  const call = async <T>(
    { route, url, apiKey, model }: Provider,
    system: string,
    user: string,
    parse: (reply: string) => T | null,
    deadline: number,
  ) => {
    const started = Date.now();
    // H5: never log the prompt, request or reply; only timing, outcome and counts.
    const done = (errorCode?: string, itemCount?: number) =>
      log({ route, ms: Date.now() - started, errorCode, itemCount });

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
              { role: "system", content: system },
              { role: "user", content: user },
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
        const out = typeof content === "string" ? parse(content) : null;
        if (out) {
          done(undefined, itemCount(out));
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

  return async (system, user, parse) => {
    const now = Date.now();
    if (now < pausedUntil) return skip("paused");
    recent = recent.filter((t) => now - t < 60_000);
    if (recent.length >= maxPerMin) return skip("over_quota");
    recent.push(now);
    const deadline = now + timeoutMs;
    let out = await call(main, system, user, parse, deadline);
    if (!out && backup && deadline - Date.now() >= MIN_BACKUP_MS)
      out = await call(backup, system, user, parse, deadline);
    if (out) failures = 0;
    else if (++failures >= 3) {
      failures = 0;
      pausedUntil = Date.now() + 60_000;
    }
    return out;
  };
}

interface Provider {
  route: string;
  url: string;
  apiKey: string;
  model: string;
}
function provider(route: string, apiKey?: string, model?: string, baseUrl?: string) {
  if (!apiKey || !model) return null;
  const url = `${(baseUrl || OPENROUTER).replace(/\/+$/, "")}/chat/completions`;
  return { route, url, apiKey, model } satisfies Provider;
}

const MAX_REPLY_CHARS = 200_000;
// For the log only: how many items or answers came back.
const itemCount = (out: unknown) => {
  const o = out as { items?: unknown[]; answers?: unknown[] } | unknown[];
  return Array.isArray(o) ? o.length : (o.items ?? o.answers)?.length;
};
const MIN_BACKUP_MS = 1500; // less than this left: not worth a second call
const skip = (errorCode: string) => {
  log({ route: "llm", ms: 0, errorCode });
  return null;
};
