"use client";

import { Copy, Printer } from "lucide-react";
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
      <p className="text-xs text-zinc-600">
        Filled only from confirmed points. Type into any field once the client confirms it.
      </p>

      {result.brief.map((section) => (
        <fieldset key={section.id} className="flex flex-col gap-3">
          <legend className="mb-1 text-base font-semibold">{section.title}</legend>
          {section.fields.map((f) => (
            <Field key={f.id} field={f} dispatch={dispatch} />
          ))}
        </fieldset>
      ))}

      {result.checklist.length > 0 && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-base font-semibold">Deliverables checklist</legend>
          {result.checklist.map((c) => (
            <label
              key={c.id}
              className={`flex items-start gap-2 text-sm ${c.confirmed ? "" : "text-zinc-600"}`}
            >
              <input
                type="checkbox"
                checked={c.confirmed}
                onChange={() => dispatch({ type: "toggleChecklist", id: c.id })}
                className="mt-0.5 size-4 accent-zinc-900"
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
        <div>
          <h3 className="mb-1 text-base font-semibold">To be confirmed ({open.length})</h3>
          <ul className="list-disc pl-5 text-sm text-zinc-700">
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
        <label htmlFor={id} className="text-sm font-medium text-zinc-800">
          {f.label}
        </label>
        {f.value === null && (
          <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-800">
            To be confirmed
          </span>
        )}
        {f.editedByUser && <span className="text-xs text-zinc-600">edited by you</span>}
      </div>
      <textarea
        id={id}
        rows={1}
        value={f.value ?? ""}
        placeholder="To be confirmed"
        onChange={(e) => dispatch({ type: "updateField", id: f.id, value: e.target.value })}
        className="field-sizing-content min-h-9 w-full resize-y rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm placeholder:text-zinc-500"
        aria-describedby={f.clientSaid ? `${id}-said` : undefined}
      />
      {f.clientSaid && (
        <p id={`${id}-said`} className="text-xs text-zinc-600">
          client said: “{f.clientSaid}”
        </p>
      )}
    </div>
  );
}
