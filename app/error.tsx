"use client";

import { DRAFT_KEY } from "@/state/store";

/** Last resort if the page crashes while rendering: offer a clean restart. */
export default function Error() {
  const reset = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* storage blocked: reloading still helps */
    }
    location.reload();
  };
  return (
    <main className="mx-auto flex max-w-lg flex-1 flex-col items-start gap-4 px-4 py-20">
      <h1 className="font-display text-3xl font-semibold">Something went wrong</h1>
      <p className="text-stone-800">
        BriefReady hit an unexpected problem. Resetting clears the draft saved in this browser and
        reloads the page. Nothing was sent anywhere.
      </p>
      <button
        type="button"
        onClick={reset}
        className="rounded-[3px] border-[1.5px] border-ink bg-ink px-4 py-2 text-sm font-semibold text-sheet"
      >
        Reset this page
      </button>
    </main>
  );
}
