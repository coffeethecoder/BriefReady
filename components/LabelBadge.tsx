import { CircleCheck, CircleHelp, CircleX } from "lucide-react";
import type { Label } from "@/lib/types";

// H9: never colour alone — icon + word + (in the request) underline style.
export const LABEL_META: Record<
  Label,
  { word: string; Icon: typeof CircleCheck; badge: string; mark: string }
> = {
  confirmed: {
    word: "Confirmed",
    Icon: CircleCheck,
    badge: "text-emerald-800",
    mark: "bg-emerald-300/35 decoration-emerald-700 decoration-solid",
  },
  unclear: {
    word: "Unclear",
    Icon: CircleHelp,
    badge: "text-amber-800",
    mark: "bg-amber-300/45 decoration-amber-700 decoration-dashed",
  },
  missing: {
    word: "Missing",
    Icon: CircleX,
    badge: "text-rose-800",
    mark: "",
  },
};

/** Labels look like rubber stamps: word + icon + border, never colour alone. */
export function LabelBadge({ label }: { label: Label }) {
  const { word, Icon, badge } = LABEL_META[label];
  return (
    <span className={`stamp ${badge}`}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />
      {word}
    </span>
  );
}

/** Panel heading with a red-pen step numeral, so the flow reads 1 → 2 → 3. */
export function StepHeading({
  n,
  id,
  children,
}: {
  n: number;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <h2 id={id} className="flex items-baseline gap-2 font-display text-2xl font-semibold">
      <StepBadge n={n} />
      {children}
    </h2>
  );
}

export function StepBadge({ n }: { n: number }) {
  return (
    <span aria-hidden className="font-display text-3xl font-normal italic leading-none text-pen">
      {n}.
    </span>
  );
}

export const card = "sheet taped rounded-[2px] p-5";
export const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-[3px] border-[1.5px] border-ink bg-sheet px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-ink hover:text-sheet disabled:cursor-not-allowed disabled:border-stone-400 disabled:bg-transparent disabled:text-stone-600";
export const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 rounded-[3px] border-[1.5px] border-ink bg-ink px-4 py-2 text-sm font-semibold text-sheet shadow-[3px_3px_0_0_var(--pen)] transition hover:-translate-y-px hover:shadow-[4px_4px_0_0_var(--pen)] active:translate-y-px active:shadow-[1px_1px_0_0_var(--pen)] disabled:cursor-not-allowed disabled:border-stone-400 disabled:bg-stone-300 disabled:text-stone-700 disabled:shadow-none disabled:translate-y-0";
export const btnGhost =
  "inline-flex items-center justify-center gap-1 rounded-[3px] px-2 py-1 text-sm text-stone-700 transition hover:bg-ink/10 hover:text-ink disabled:opacity-40";
export const input =
  "rounded-[3px] border-[1.5px] border-ink/70 bg-sheet px-2 py-1 text-sm text-ink transition focus:border-ink";
