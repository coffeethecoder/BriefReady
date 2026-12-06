"use client";

import { CircleHelp, Clock, Copy, Printer } from "lucide-react";
import type { Dispatch } from "react";
import { toBeConfirmed } from "@/lib/pipeline/brief";
import { briefToText } from "@/lib/pipeline/export";
import type { AnalysisResult, BriefField } from "@/lib/types";
import type { Action } from "@/state/store";
import { btn } from "./LabelBadge";

export function BriefPanel({
  result,
  dispatch,
  onCopy,
}: {
  result: AnalysisResult;
  dispatch: Dispatch<Action>;
  onCopy: (text: string) => void;
}) {
  const open = toBeConfirmed(result.items);
  return (
    <section aria-label="Brief" className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => onCopy(briefToText(result))}>
          <Copy aria-hidden className="size-4" /> Copy as Markdown
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => onCopy(briefToText(result, { plain: true }))}
        >
          <Copy aria-hidden className="size-4" /> Copy as plain text
        </button>
        <button type="button" className={btn} onClick={() => window.print()}>
          <Printer aria-hidden className="size-4" /> Print / Save PDF
        </button>
      </div>
      <p className="text-xs text-stone-600">
        Filled only from confirmed points. Type into any field once the client confirms it.
      </p>

      {result.brief.map((section) => (
        <fieldset key={section.id} className="flex flex-col gap-3 border-t-[1.5px] border-ink pt-2">
          <legend className="pr-2 font-display text-lg font-semibold text-ink">
            {section.title}
          </legend>
          {section.fields.map((f) => (
            <Field key={f.id} field={f} dispatch={dispatch} />
          ))}
        </fieldset>
      ))}

      {result.checklist.length > 0 && (
        <fieldset className="flex flex-col gap-2 border-t-[1.5px] border-ink pt-2">
          <legend className="pr-2 font-display text-lg font-semibold text-ink">
            Deliverables checklist
          </legend>
          {result.checklist.map((c) => (
            <label
              key={c.id}
              className={`flex items-start gap-2 text-sm ${c.confirmed ? "" : "text-stone-600"}`}
            >
              <input
                type="checkbox"
                checked={c.confirmed}
                onChange={() => dispatch({ type: "toggleChecklist", id: c.id })}
                className="mt-0.5 size-4 accent-ink"
              />
              <span>
                {c.text}
                {!c.confirmed && <span className="ml-1 font-medium">— To be confirmed</span>}
                {c.editedByUser && <span className="ml-1 text-xs">(edited by you)</span>}
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {open.length > 0 && (
        <div className="-rotate-[0.4deg] bg-pad p-4 shadow-[0_10px_16px_-12px_rgb(29_27_23/0.6)]">
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-lg font-semibold text-ink">
            <CircleHelp aria-hidden className="size-4" /> To be confirmed ({open.length})
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
            {open.map((i) => (
              <li key={i.id}>{i.statement}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Field({ field: f, dispatch }: { field: BriefField; dispatch: Dispatch<Action> }) {
  const id = `field-${f.id}`;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <label htmlFor={id} className="text-sm font-medium text-stone-800">
          {f.label}
        </label>
        {f.value === null && (
          <span className="stamp text-stone-700">
            <Clock aria-hidden className="size-3" />
            To be confirmed
          </span>
        )}
        {f.editedByUser && (
          <span className="font-hand text-lg leading-none text-pen">edited by you</span>
        )}
      </div>
      <textarea
        id={id}
        rows={1}
        value={f.value ?? ""}
        placeholder="To be confirmed"
        onChange={(e) => dispatch({ type: "updateField", id: f.id, value: e.target.value })}
        className="field-sizing-content min-h-9 w-full resize-y border-0 border-b-[1.5px] border-dotted border-ink/50 bg-transparent px-1 py-1 text-sm transition placeholder:font-hand placeholder:text-lg placeholder:text-stone-600 focus:border-solid focus:border-ink focus:bg-white"
        aria-describedby={f.clientSaid ? `${id}-said` : undefined}
      />
      {f.clientSaid && (
        <p id={`${id}-said`} className="text-xs italic text-stone-600">
          client said: “{f.clientSaid}”
        </p>
      )}
    </div>
  );
}
