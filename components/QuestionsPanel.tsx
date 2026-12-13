"use client";

import { ArrowDown, ArrowUp, Copy, MailCheck, Plus, Trash2 } from "lucide-react";
import { useState, type Dispatch } from "react";
import { questionsToChat, questionsToEmail } from "@/lib/pipeline/export";
import type { Tone } from "@/lib/pipeline/questions";
import type { AnalysisResult } from "@/lib/types";
import type { Action } from "@/state/store";
import { btn, btnGhost, btnPrimary } from "./LabelBadge";

const PRIORITY_WORD = { blocking: "Blocking", quality: "Quality", nice: "Nice to know" } as const;
const PRIORITY_STYLE = {
  blocking: "text-rose-800",
  quality: "text-amber-800",
  nice: "text-stone-700",
} as const;

export function QuestionsPanel({
  result,
  tone,
  replyText,
  dispatch,
  onCopy,
  onApplyReply,
}: {
  result: AnalysisResult;
  tone: Tone;
  replyText: string;
  dispatch: Dispatch<Action>;
  onCopy: (text: string) => void;
  onApplyReply: () => Promise<string>;
}) {
  const qs = result.questions;
  const ready = qs.filter((q) => q.text.trim());
  return (
    <section aria-label="Questions for the client" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Tone" className="inline-flex border-[1.5px] border-ink">
          {(["friendly", "formal"] as Tone[]).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tone === t}
              onClick={() => dispatch({ type: "setTone", tone: t })}
              className="px-3 py-1 text-sm font-medium capitalize text-ink transition aria-pressed:bg-ink aria-pressed:text-sheet"
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={btn}
            disabled={!ready.length}
            onClick={() => onCopy(questionsToEmail(ready))}
          >
            <Copy aria-hidden className="size-4" /> Copy as email
          </button>
          <button
            type="button"
            className={btn}
            disabled={!ready.length}
            onClick={() => onCopy(questionsToChat(ready))}
          >
            <Copy aria-hidden className="size-4" /> Copy as chat message
          </button>
        </div>
      </div>
      <p className="text-xs text-stone-600">
        Most important first. Edit, reorder or delete before you copy. Nothing is sent for you.
      </p>

      {qs.length === 0 && (
        <p className="text-sm text-stone-600">No open questions — everything is confirmed.</p>
      )}
      <ol className="flex flex-col gap-3">
        {qs.map((q, n) => (
          <li key={q.id} className="flex gap-3 border-b border-ink/20 pb-3">
            <span
              className="w-6 shrink-0 font-display text-2xl italic leading-tight text-pen"
              aria-hidden
            >
              {n + 1}.
            </span>
            <div className="flex flex-1 flex-col gap-1">
              <textarea
                aria-label={`Question ${n + 1}`}
                value={q.text}
                rows={2}
                placeholder="Type your question…"
                onChange={(e) =>
                  dispatch({ type: "updateQuestion", id: q.id, text: e.target.value })
                }
                className="field-sizing-content w-full resize-y border-[1.5px] border-ink/20 bg-white px-2.5 py-1.5 text-[0.95rem] transition focus:border-ink"
              />
              <div className="flex flex-wrap items-center gap-1 text-xs text-stone-600">
                <span className={`stamp ${PRIORITY_STYLE[q.priority]}`}>
                  {PRIORITY_WORD[q.priority]}
                </span>
                {q.editedByUser && <span>· edited by you</span>}
                <span className="ml-auto flex gap-0.5">
                  <button
                    type="button"
                    className={btnGhost}
                    disabled={n === 0}
                    aria-label={`Move question ${n + 1} up`}
                    onClick={() => dispatch({ type: "moveQuestion", id: q.id, by: -1 })}
                  >
                    <ArrowUp aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    className={btnGhost}
                    disabled={n === qs.length - 1}
                    aria-label={`Move question ${n + 1} down`}
                    onClick={() => dispatch({ type: "moveQuestion", id: q.id, by: 1 })}
                  >
                    <ArrowDown aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    className={btnGhost}
                    aria-label={`Delete question ${n + 1}`}
                    onClick={() => dispatch({ type: "deleteQuestion", id: q.id })}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </span>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div>
        <button type="button" className={btn} onClick={() => dispatch({ type: "addQuestion" })}>
          <Plus aria-hidden className="size-4" /> Add question
        </button>
      </div>
      <ReplyBox text={replyText} dispatch={dispatch} onApply={onApplyReply} />
    </section>
  );
}

/** Step 4: paste the client's answers; points they settle move to Confirmed, quoting the reply. */
function ReplyBox({
  text,
  dispatch,
  onApply,
}: {
  text: string;
  dispatch: Dispatch<Action>;
  onApply: () => Promise<string>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <section
      aria-labelledby="reply-h"
      className="mt-2 flex flex-col gap-2 border-t-[1.5px] border-ink pt-4"
    >
      <h3 id="reply-h" className="flex items-center gap-2 font-display text-lg font-semibold">
        <MailCheck aria-hidden className="size-5 text-pen" /> Client replied?
      </h3>
      <label htmlFor="reply-text" className="text-sm text-stone-800">
        Paste their answers. Points the reply settles move to Confirmed and quote it. Numbered
        answers (1., 2., …) match the questions in the order you copied them.
      </label>
      <textarea
        id="reply-text"
        rows={5}
        value={text}
        onChange={(e) => dispatch({ type: "setReply", text: e.target.value })}
        placeholder="Paste the client's reply here…"
        className="pad w-full resize-y border-[1.5px] border-ink/25 text-ink placeholder:font-hand placeholder:text-xl placeholder:text-stone-600 focus:border-ink"
      />
      <div>
        <button
          type="button"
          className={btnPrimary}
          disabled={!text.trim() || busy}
          onClick={async () => {
            setBusy(true);
            setMessage("");
            setMessage(await onApply());
            setBusy(false);
          }}
        >
          {busy ? "Reading the reply…" : "Update from reply"}
        </button>
      </div>
      <p role="status" className="text-sm text-stone-800">
        {message}
      </p>
    </section>
  );
}
