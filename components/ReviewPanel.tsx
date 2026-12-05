"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { Eye, MoreHorizontal } from "lucide-react";
import { useState, type Dispatch } from "react";
import { CATEGORIES, type Category, type Label, type ReviewItem } from "@/lib/types";
import type { Action, State } from "@/state/store";
import { LabelBadge, LABEL_META, btn, btnGhost, btnPrimary } from "./LabelBadge";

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
      <section aria-labelledby="review-h" className="flex flex-col gap-2">
        <h2 id="review-h" className="text-lg font-semibold">
          Review
        </h2>
        <p className="text-sm text-zinc-600">
          After you analyse a request, every point appears here as <strong>Confirmed</strong>,{" "}
          <strong>Unclear</strong> or <strong>Missing</strong>. Confirmed and unclear points quote
          the request.
        </p>
      </section>
    );
  }

  const count = (l: Label) => result.items.filter((i) => !i.dismissed && i.label === l).length;
  const shown = result.items.filter((i) => filter === "all" || i.label === filter);

  return (
    <section aria-labelledby="review-h" className="flex flex-col gap-3">
      <h2 id="review-h" className="text-lg font-semibold">
        Review
      </h2>
      <div role="group" aria-label="Filter review items" className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className="rounded-full border border-zinc-300 px-3 py-1 text-sm aria-pressed:border-zinc-900 aria-pressed:bg-zinc-900 aria-pressed:text-white"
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
            <h3 className="mt-2 text-sm font-semibold text-zinc-800">
              {CATEGORY_TITLES[cat]} <span className="font-normal text-zinc-600">· {summary}</span>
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
      {!shown.length && <p className="text-sm text-zinc-600">No items with this label.</p>}
    </section>
  );
}

function ReviewSkeleton() {
  return (
    <section aria-label="Review loading" className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Review</h2>
      <p className="text-sm text-zinc-600">Analysing… usually 10–20 seconds.</p>
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-20 animate-pulse rounded-md bg-zinc-100 motion-reduce:animate-none"
        />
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
  const update = (patch: Partial<ReviewItem>) =>
    dispatch({ type: "updateItem", id: item.id, patch });

  return (
    <li
      id={`item-${item.id}`}
      tabIndex={-1}
      onMouseEnter={() => item.span && dispatch({ type: "setActive", id: item.id })}
      onMouseLeave={() => dispatch({ type: "setActive", id: null })}
      onFocus={() => item.span && dispatch({ type: "setActive", id: item.id })}
      className={`rounded-md border bg-white p-3 text-sm ${
        active ? "border-zinc-900 ring-2 ring-zinc-900" : "border-zinc-200"
      } ${item.dismissed ? "opacity-60" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <LabelBadge label={item.label} />
          {item.source === "rules" && <Tag>found by rules</Tag>}
          {item.source === "checklist" && <Tag>from checklist</Tag>}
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
              className="z-50 min-w-48 rounded-md border border-zinc-200 bg-white p-1 text-sm shadow-lg"
            >
              <Menu.Label className="px-2 py-1 text-xs text-zinc-600">Change label</Menu.Label>
              {(["confirmed", "unclear", "missing"] as Label[])
                .filter((l) => l !== item.label)
                .map((l) => (
                  <Menu.Item
                    key={l}
                    className={menuItem}
                    onSelect={() =>
                      l === "confirmed" ? setMode({ kind: "confirm" }) : update({ label: l })
                    }
                  >
                    Mark as {LABEL_META[l].word}
                  </Menu.Item>
                ))}
              <Menu.Separator className="my-1 h-px bg-zinc-200" />
              <Menu.Item className={menuItem} onSelect={() => setMode({ kind: "edit" })}>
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

      {mode.kind === "view" && <p className="mt-2 font-medium text-zinc-900">{item.statement}</p>}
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
          initial={item.label === "missing" ? "" : item.statement}
          confirming
          onCancel={() => setMode({ kind: "view" })}
          onSave={(statement, userNote) => {
            update({ label: "confirmed", statement, userNote: userNote || undefined });
            setMode({ kind: "view" });
          }}
        />
      )}

      {item.quote && (
        <p className="mt-1 text-zinc-700">
          <span className="sr-only">Quote from the request: </span>“{item.quote}”{" "}
          {item.span && (
            <button
              type="button"
              className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-zinc-700 underline"
              onClick={() => onShowInRequest(item.id)}
            >
              <Eye aria-hidden className="size-3.5" /> Show in request
            </button>
          )}
        </p>
      )}
      {item.reason && item.label !== "confirmed" && (
        <p className="mt-1 text-zinc-600">{item.reason}</p>
      )}
      {item.userNote && <p className="mt-1 text-zinc-600">Note: {item.userNote}</p>}
    </li>
  );
}

const menuItem = "cursor-pointer rounded px-2 py-1.5 outline-none data-[highlighted]:bg-zinc-100";

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-700">{children}</span>
  );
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
      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-700">
        {confirming ? "What was confirmed?" : "Statement"}
        <input
          autoFocus
          required
          value={statement}
          onChange={(e) => setStatement(e.target.value)}
          maxLength={140}
          placeholder={confirming ? "e.g. Budget ₹30,000, fixed" : undefined}
          className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm font-normal"
        />
      </label>
      {confirming && (
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-700">
          How was this confirmed? (optional)
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            placeholder="e.g. Client confirmed on a call, 5 Dec"
            className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm font-normal"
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
