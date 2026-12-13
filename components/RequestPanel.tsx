"use client";

import { Check, HelpCircle, Lock, PenLine, Pencil } from "lucide-react";
import type { Dispatch } from "react";
import type { ReviewItem } from "@/lib/types";
import type { Action, State } from "@/state/store";
import { LABEL_META, StepHeading, btn, btnPrimary } from "./LabelBadge";

const MIN = 20;
const MAX = 10000;

export function RequestPanel({
  state,
  dispatch,
  options,
  onAnalyze,
  onShowItem,
}: {
  state: State;
  dispatch: Dispatch<Action>;
  options: React.ReactNode;
  onAnalyze: () => void;
  onShowItem: (id: string) => void;
}) {
  const { text, status, error, result, editingRequest } = state;
  const len = text.trim().length;

  if (result && !editingRequest) {
    return (
      <section aria-labelledby="request-h" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <StepHeading n={1} id="request-h">
            Request
          </StepHeading>
          <button type="button" className={btn} onClick={() => dispatch({ type: "editRequest" })}>
            <Pencil aria-hidden className="size-4" /> Edit request
          </button>
        </div>
        {options}
        <p className="text-xs text-stone-600">
          Phrases the review relies on are underlined: solid ✓ = confirmed, dashed ? = unclear.
          Select one to see its review item.
        </p>
        <HighlightedRequest
          text={result.displayText}
          items={result.items}
          activeId={state.activeItemId}
          onHover={(id) => dispatch({ type: "setActive", id })}
          onSelect={onShowItem}
        />
      </section>
    );
  }

  const tooShort = len < MIN;
  const tooLong = text.length > MAX; // no maxLength: a long paste is shown, not silently cut
  return (
    <section aria-labelledby="request-h" className="flex flex-col gap-3">
      <StepHeading n={1} id="request-h">
        Request
      </StepHeading>
      <label htmlFor="request-text" className="text-sm text-stone-800">
        Paste one project request from a client (chat or email).
      </label>
      <textarea
        id="request-text"
        value={text}
        onChange={(e) => dispatch({ type: "setText", text: e.target.value })}
        placeholder="Paste the client's message here…"
        rows={12}
        className="pad w-full resize-y border-[1.5px] border-ink/25 text-ink shadow-[inset_0_2px_6px_-3px_rgb(29_27_23/0.25)] transition placeholder:font-hand placeholder:text-xl placeholder:text-stone-600 focus:border-ink"
        aria-describedby="request-count request-privacy"
      />
      {options}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          id="request-count"
          className={`text-sm tabular-nums ${tooLong ? "font-semibold text-rose-800" : "text-stone-600"}`}
          aria-live="polite"
        >
          {text.length.toLocaleString("en-IN")} / 10,000
          {len > 0 && tooShort ? ` · at least ${MIN} characters` : ""}
          {tooLong ? ` · too long: shorten by ${(text.length - MAX).toLocaleString("en-IN")}` : ""}
        </span>
        <button
          type="button"
          className={btnPrimary}
          disabled={tooShort || tooLong || status === "loading"}
          onClick={onAnalyze}
        >
          <PenLine aria-hidden className="size-4" />
          {status === "loading" ? "Analysing…" : "Analyse request"}
        </button>
      </div>
      {error && <ErrorMessage error={error} onRetry={onAnalyze} />}
      <p id="request-privacy" className="flex items-start gap-1.5 text-xs text-stone-600">
        <Lock aria-hidden className="mt-px size-3.5 shrink-0 text-ink" />
        Your text is processed to create the review and is not stored on our server.
      </p>
    </section>
  );
}

const ERRORS: Record<string, string> = {
  too_short: "The request is too short. Paste at least 20 characters.",
  too_long: "The request is too long. The limit is 10,000 characters.",
  invalid_body: "Something went wrong sending the request. Please try again.",
  rate_limited: "Too many analyses in a minute.",
  internal: "Something went wrong on our side. Please try again.",
  network: "Couldn't reach the server. Check your connection and try again.",
  draft_invalid: "Your saved draft couldn't be restored, so BriefReady started fresh.",
};
const NO_RETRY = ["too_short", "too_long", "draft_invalid"];

function ErrorMessage({ error, onRetry }: { error: State["error"]; onRetry: () => void }) {
  if (!error) return null;
  const wait = error.retryAfterSec ? ` Try again in ${error.retryAfterSec} seconds.` : "";
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-2 border-[1.5px] border-rose-700 bg-rose-50 p-3 text-sm text-rose-900"
    >
      <span>{(ERRORS[error.code] ?? ERRORS.internal) + wait}</span>
      {!NO_RETRY.includes(error.code) && (
        <button type="button" className={btn} onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

/** Split the text at every span boundary; each segment is marked by the shortest item covering it. */
function segments(text: string, items: ReviewItem[]) {
  const marked = items.filter((i) => i.span && !i.dismissed && i.label !== "missing");
  const cuts = new Set([0, text.length]);
  for (const i of marked) cuts.add(i.span!.start).add(i.span!.end);
  const points = [...cuts].sort((a, b) => a - b);
  const out: { start: number; end: number; item: ReviewItem | null; last: boolean }[] = [];
  for (let k = 0; k < points.length - 1; k++) {
    const [start, end] = [points[k], points[k + 1]];
    const covering = marked
      .filter((i) => i.span!.start <= start && i.span!.end >= end)
      .sort((a, b) => a.span!.end - a.span!.start - (b.span!.end - b.span!.start));
    const item = covering[0] ?? null;
    out.push({ start, end, item, last: !!item && item.span!.end === end });
  }
  return out;
}

export function HighlightedRequest({
  text,
  items,
  activeId,
  onHover,
  onSelect,
}: {
  text: string;
  items: ReviewItem[];
  activeId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="pad whitespace-pre-wrap border-[1.5px] border-ink/25 text-ink">
      {segments(text, items).map(({ start, end, item, last }) => {
        const chunk = text.slice(start, end);
        if (!item) return <span key={start}>{chunk}</span>;
        const meta = LABEL_META[item.label];
        const Icon = item.label === "confirmed" ? Check : HelpCircle;
        const active = activeId === item.id;
        return (
          <button
            key={start}
            type="button"
            data-mark={item.id}
            aria-describedby={`item-${item.id}`}
            aria-label={`${meta.word}: ${chunk}. Show review item`}
            onClick={() => onSelect(item.id)}
            onMouseEnter={() => onHover(item.id)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(item.id)}
            onBlur={() => onHover(null)}
            className={`inline cursor-pointer rounded-sm text-left underline decoration-2 underline-offset-4 [box-decoration-break:clone] ${meta.mark} ${
              active ? "outline-2 outline-offset-1 outline-pen" : ""
            }`}
          >
            {chunk}
            {last && <Icon aria-hidden className="ml-0.5 inline size-3.5 align-text-top" />}
          </button>
        );
      })}
    </div>
  );
}
