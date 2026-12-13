"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { Eye, Info, MoreHorizontal } from "lucide-react";
import { useRef, useState, type Dispatch } from "react";
import { CATEGORIES, type Category, type Label, type ReviewItem } from "@/lib/types";
import type { Action, State } from "@/state/store";
import {
  LabelBadge,
  LABEL_META,
  StepHeading,
  btn,
  btnGhost,
  btnPrimary,
  input,
} from "./LabelBadge";

const CATEGORY_TITLES: Record<Category, string> = {
  deliverables: "Deliverables",
  features: "Features",
  content: "Content",
  dates: "Dates",
  budget: "Budget",
  responsibilities: "Responsibilities",
  constraints: "Constraints",
  acceptance: "Acceptance",
};

type Filter = "all" | Label;
const FILTERS: Filter[] = ["all", "confirmed", "unclear", "missing"];

export function ReviewPanel({
  state,
  dispatch,
  onShowInRequest,
}: {
  state: State;
  dispatch: Dispatch<Action>;
  onShowInRequest: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const { result, status } = state;

  if (status === "loading" && !result) return <ReviewSkeleton />;
  if (!result) {
    return (
      <section aria-labelledby="review-h" className="flex flex-col gap-4">
        <StepHeading n={2} id="review-h">
          Review
        </StepHeading>
        <div className="flex flex-col items-center gap-3 border-[1.5px] border-dashed border-ink/30 px-6 py-10 text-center">
          <p className="font-hand text-2xl leading-tight text-pen">
            the marked-up review lands here
          </p>
          <p className="max-w-xs text-sm text-stone-700">
            Every point gets a stamp. Confirmed and unclear points quote the request.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(["confirmed", "unclear", "missing"] as Label[]).map((l) => (
              <LabelBadge key={l} label={l} />
            ))}
          </div>
        </div>
      </section>
    );
  }

  const count = (l: Label) => result.items.filter((i) => !i.dismissed && i.label === l).length;
  const shown = result.items.filter((i) => filter === "all" || i.label === filter);

  return (
    <section aria-labelledby="review-h" className="flex flex-col gap-3">
      <StepHeading n={2} id="review-h">
        Review
      </StepHeading>
      {result.mode === "rules_only" && (
        // H8: a quiet, honest note when the AI step was off, slow or unavailable.
        <p className="-mt-1 flex items-center gap-1.5 font-mono text-xs text-stone-700">
          <Info aria-hidden className="size-3.5 shrink-0" />
          Checked by rules. Some requirements may need confirming by hand.
        </p>
      )}
      <div role="group" aria-label="Filter review items" className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className="rounded-full border-[1.5px] border-ink/60 px-3 py-0.5 text-sm font-medium text-ink transition hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-sheet"
          >
            {f === "all" ? `All (${result.items.length})` : `${LABEL_META[f].word} (${count(f)})`}
          </button>
        ))}
      </div>
      {CATEGORIES.map((cat) => {
        const group = shown.filter((i) => i.category === cat);
        if (!group.length) return null;
        const all = result.items.filter((i) => i.category === cat && !i.dismissed);
        const summary = (["confirmed", "unclear", "missing"] as Label[])
          .map((l) => [all.filter((i) => i.label === l).length, l] as const)
          .filter(([n]) => n)
          .map(([n, l]) => `${n} ${l}`)
          .join(" · ");
        return (
          <div key={cat} className="flex flex-col gap-2">
            <h3 className="mt-3 flex items-baseline gap-2 border-b border-ink/30 pb-1 font-display text-lg font-semibold">
              {CATEGORY_TITLES[cat]}{" "}
              <span className="font-mono text-xs font-normal text-stone-700">· {summary}</span>
            </h3>
            <ul className="flex flex-col gap-2">
              {group.map((item) => (
                <ReviewItemCard
                  key={item.id}
                  item={item}
                  active={state.activeItemId === item.id}
                  dispatch={dispatch}
                  onShowInRequest={onShowInRequest}
                />
              ))}
            </ul>
          </div>
        );
      })}
      {!shown.length && <p className="text-sm text-stone-600">No items with this label.</p>}
    </section>
  );
}

function ReviewSkeleton() {
  return (
    <section aria-label="Review loading" className="flex flex-col gap-3">
      <StepHeading n={2}>Review</StepHeading>
      <p className="text-sm text-stone-600">Analysing…</p>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-20 animate-pulse bg-ink/5 motion-reduce:animate-none" />
      ))}
    </section>
  );
}

type Mode = { kind: "view" } | { kind: "edit" } | { kind: "confirm" };

function ReviewItemCard({
  item,
  active,
  dispatch,
  onShowInRequest,
}: {
  item: ReviewItem;
  active: boolean;
  dispatch: Dispatch<Action>;
  onShowInRequest: (id: string) => void;
}) {
  const [mode, setMode] = useState<Mode>({ kind: "view" });
  const formOpening = useRef(false);
  const cardRef = useRef<HTMLLIElement>(null);
  const openForm = (next: Mode) => {
    formOpening.current = true;
    setMode(next);
  };
  const update = (patch: Partial<ReviewItem>) =>
    dispatch({ type: "updateItem", id: item.id, patch });

  return (
    <li
      id={`item-${item.id}`}
      ref={cardRef}
      tabIndex={-1}
      onMouseEnter={() => item.span && dispatch({ type: "setActive", id: item.id })}
      onMouseLeave={() => dispatch({ type: "setActive", id: null })}
      onFocus={() => item.span && dispatch({ type: "setActive", id: item.id })}
      className={`border bg-white p-3.5 pt-2.5 text-sm shadow-[0_6px_12px_-10px_rgb(29_27_23/0.6)] transition ${
        active ? "border-pen ring-2 ring-pen" : "border-ink/20 hover:-transtone-y-px"
      } ${item.dismissed ? "opacity-60" : ""}`}
    >
      {/* index card: red header rule */}
      <div className="-mx-3.5 flex items-start justify-between gap-2 border-b border-pen/50 px-3.5 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <LabelBadge label={item.label} />
          {item.source === "rules" && <Tag>found by rules</Tag>}
          {item.source === "checklist" && <Tag>from checklist</Tag>}
          {item.reply && <Tag>from client reply</Tag>}
          {item.editedByUser && <Tag>edited by you</Tag>}
          {item.dismissed && <Tag>dismissed</Tag>}
        </div>
        <Menu.Root>
          <Menu.Trigger className={btnGhost} aria-label={`Actions for: ${item.statement}`}>
            <MoreHorizontal aria-hidden className="size-4" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content
              align="end"
              className="sheet z-50 min-w-48 rounded-[2px] p-1 text-sm"
              // After "Edit" or "Mark as Confirmed", let the new form keep focus instead of
              // returning it to the menu button.
              onCloseAutoFocus={(e) => {
                if (formOpening.current) {
                  e.preventDefault();
                  cardRef.current?.querySelector<HTMLInputElement>("form input")?.focus();
                }
                formOpening.current = false;
              }}
            >
              <Menu.Label className="px-2 py-1 text-xs font-medium text-stone-600">
                Change label
              </Menu.Label>
              {(["confirmed", "unclear", "missing"] as Label[])
                .filter((l) => l !== item.label)
                .map((l) => (
                  <Menu.Item
                    key={l}
                    className={menuItem}
                    onSelect={() =>
                      l === "confirmed" ? openForm({ kind: "confirm" }) : update({ label: l })
                    }
                  >
                    Mark as {LABEL_META[l].word}
                  </Menu.Item>
                ))}
              <Menu.Separator className="my-1 h-px bg-ink/20" />
              <Menu.Item className={menuItem} onSelect={() => openForm({ kind: "edit" })}>
                Edit statement
              </Menu.Item>
              <Menu.Item
                className={menuItem}
                onSelect={() => update({ dismissed: !item.dismissed })}
              >
                {item.dismissed ? "Restore" : "Dismiss"}
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>

      {mode.kind === "view" && <p className="mt-2 font-medium text-ink">{item.statement}</p>}
      {mode.kind === "edit" && (
        <StatementForm
          initial={item.statement}
          onCancel={() => setMode({ kind: "view" })}
          onSave={(statement) => {
            update({ statement });
            setMode({ kind: "view" });
          }}
        />
      )}
      {mode.kind === "confirm" && (
        <StatementForm
          initial="" // the statement describes the gap, not what the client agreed
          confirming
          onCancel={() => setMode({ kind: "view" })}
          onSave={(statement, userNote) => {
            update({ label: "confirmed", statement, userNote: userNote || undefined });
            setMode({ kind: "view" });
          }}
        />
      )}

      {item.quote && (
        <p className="mt-1.5 text-stone-700">
          <span className="sr-only">Quote from the request: </span>
          <span className="font-display italic">“{item.quote}”</span>{" "}
          {item.span && (
            <button
              type="button"
              className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-pen underline underline-offset-2"
              onClick={() => onShowInRequest(item.id)}
            >
              <Eye aria-hidden className="size-3.5" /> Show in request
            </button>
          )}
        </p>
      )}
      {item.reason && item.label !== "confirmed" && (
        <p className="mt-1 text-stone-600">{item.reason}</p>
      )}
      {item.reply && (
        <p className="mt-1.5 text-stone-800">
          Client replied: <span className="font-display italic">“{item.reply.quote}”</span>
        </p>
      )}
      {item.userNote && <p className="mt-1 text-stone-600">Note: {item.userNote}</p>}
    </li>
  );
}

const menuItem =
  "cursor-pointer rounded-[2px] px-2 py-1.5 outline-none data-[highlighted]:bg-ink data-[highlighted]:text-sheet";
function Tag({ children }: { children: React.ReactNode }) {
  return <span className="font-hand text-lg leading-none text-stone-700">{children}</span>;
}

function StatementForm({
  initial,
  confirming = false,
  onSave,
  onCancel,
}: {
  initial: string;
  confirming?: boolean;
  onSave: (statement: string, note: string) => void;
  onCancel: () => void;
}) {
  const [statement, setStatement] = useState(initial);
  const [note, setNote] = useState("");
  return (
    <form
      className="mt-2 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (statement.trim()) onSave(statement.trim(), note.trim());
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
        {confirming ? "What was confirmed?" : "Statement"}
        <input
          autoFocus
          required
          value={statement}
          onChange={(e) => setStatement(e.target.value)}
          maxLength={140}
          placeholder={
            confirming ? "What the client agreed, e.g. ₹30,000 fixed, or 15 Oct 2027" : undefined
          }
          className={`${input} font-normal`}
        />
      </label>
      {confirming && (
        <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
          How was this confirmed? (optional)
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            placeholder="e.g. Client confirmed on a call, 5 Dec"
            className={`${input} font-normal`}
          />
        </label>
      )}
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary}>
          {confirming ? "Mark as confirmed" : "Save"}
        </button>
        <button type="button" className={btn} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
