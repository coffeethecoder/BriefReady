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
    badge: "bg-green-50 text-green-800 ring-green-700/30",
    mark: "bg-green-50 decoration-green-700 decoration-solid",
  },
  unclear: {
    word: "Unclear",
    Icon: CircleHelp,
    badge: "bg-amber-50 text-amber-900 ring-amber-700/30",
    mark: "bg-amber-50 decoration-amber-700 decoration-dashed",
  },
  missing: {
    word: "Missing",
    Icon: CircleX,
    badge: "bg-red-50 text-red-800 ring-red-700/30",
    mark: "",
  },
};

export function LabelBadge({ label }: { label: Label }) {
  const { word, Icon, badge } = LABEL_META[label];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${badge}`}
    >
      <Icon aria-hidden className="size-3.5" />
      {word}
    </span>
  );
}

export const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50";
export const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40";
export const btnGhost =
  "inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 text-sm text-zinc-700 hover:bg-zinc-100 disabled:opacity-40";
