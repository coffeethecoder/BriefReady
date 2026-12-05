"use client";

import Link from "next/link";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import { FileText, Info, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { SAMPLES } from "@/lib/data/samples";
import { toBeConfirmed } from "@/lib/pipeline/brief";
import { PROJECT_TYPE_LABELS, type AnalysisResult, type ProjectType } from "@/lib/types";
import { DRAFT_KEY, draftOf, hasUserEdits, initialState, reducer, type State } from "@/state/store";
import { BriefPanel } from "./BriefPanel";
import { btn, btnPrimary } from "./LabelBadge";
import { QuestionsPanel } from "./QuestionsPanel";
import { RequestPanel } from "./RequestPanel";
import { ReviewPanel } from "./ReviewPanel";

type Tab = "request" | "review" | "brief" | "questions";
const TYPES = Object.keys(PROJECT_TYPE_LABELS) as ProjectType[];

function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

export function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [tab, setTab] = useState<Tab>("request");
  const [toast, setToast] = useState("");
  const [manualCopy, setManualCopy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | "clear" | "reanalyse">(null);
  const isDesktop = useIsDesktop();
  const restored = useRef(false);
  const { result } = state;

  // Drafts live only in this browser (H5). Restore once, then save on change (debounced).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) dispatch({ type: "restore", state: JSON.parse(raw) as Partial<State> });
    } catch {
      /* storage blocked or corrupt draft: start empty */
    }
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    const t = setTimeout(() => {
      try {
        if (state.text || state.result)
          localStorage.setItem(DRAFT_KEY, JSON.stringify(draftOf(state)));
        else localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* storage full or blocked: drafts are a convenience */
      }
    }, 500);
    return () => clearTimeout(t);
  }, [state]);

  const runAnalysis = useCallback(async () => {
    dispatch({ type: "analyzeStart" });
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: state.text,
          mask: state.mask,
          projectTypeOverride: state.projectTypeChoice === "auto" ? null : state.projectTypeChoice,
        }),
      });
      const body = await res.json().catch(() => ({ error: "internal" }));
      if (!res.ok) {
        dispatch({
          type: "analyzeError",
          error: { code: body.error ?? "internal", retryAfterSec: body.retryAfterSec },
        });
        return;
      }
      dispatch({ type: "analyzeSuccess", result: body as AnalysisResult });
      if (!isDesktop) setTab("review");
    } catch {
      dispatch({ type: "analyzeError", error: { code: "network" } });
    }
  }, [state.text, state.mask, state.projectTypeChoice, isDesktop]);

  const onAnalyze = () => (hasUserEdits(result) ? setConfirm("reanalyse") : runAnalysis());

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast("Copied");
      setTimeout(() => setToast(""), 2000);
    } catch {
      setManualCopy(text); // clipboard blocked: show the text to copy by hand
    }
  };

  const focusLater = (selector: string) =>
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(selector);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
    });
  const showItem = (id: string) => {
    if (!isDesktop) setTab("review");
    focusLater(`#item-${CSS.escape(id)}`);
  };
  const showInRequest = (id: string) => {
    if (!isDesktop) setTab("request");
    dispatch({ type: "setActive", id });
    focusLater(`[data-mark="${CSS.escape(id)}"]`);
  };

  const counts = result
    ? (["confirmed", "unclear", "missing"] as const).map(
        (l) => `${result.items.filter((i) => !i.dismissed && i.label === l).length} ${l}`,
      )
    : [];
  const announcement =
    state.status === "loading"
      ? "Analysing…"
      : state.status === "done" && result
        ? `Analysis complete: ${counts.join(", ")}.`
        : "";

  const request = (
    <RequestPanel state={state} dispatch={dispatch} onAnalyze={onAnalyze} onShowItem={showItem} />
  );
  const review = <ReviewPanel state={state} dispatch={dispatch} onShowInRequest={showInRequest} />;
  const brief = result ? (
    <BriefPanel result={result} dispatch={dispatch} onCopy={copy} />
  ) : (
    <Empty>The brief appears here after analysis, filled only from confirmed points.</Empty>
  );
  const questions = result ? (
    <QuestionsPanel result={result} tone={state.tone} dispatch={dispatch} onCopy={copy} />
  ) : (
    <Empty>Up to 7 questions for the client appear here after analysis.</Empty>
  );

  return (
    <>
      <div className="flex min-h-full flex-col print:hidden">
        <header className="border-b border-zinc-200 bg-white">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <h1 className="mr-auto flex items-center gap-2 text-xl font-bold">
              <FileText aria-hidden className="size-5" /> BriefReady
            </h1>
            <label className="flex items-center gap-2 text-sm">
              <span className="sr-only sm:not-sr-only">Try a sample</span>
              <select
                value=""
                onChange={(e) => {
                  const s = SAMPLES.find((x) => x.id === e.target.value);
                  if (!s) return;
                  dispatch({ type: "setText", text: s.text });
                  dispatch({ type: "editRequest" });
                  setTab("request");
                }}
                className="rounded-md border border-zinc-300 bg-white px-2 py-1.5"
              >
                <option value="">Choose a sample…</option>
                {SAMPLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              Project type
              <select
                value={result ? result.projectType : state.projectTypeChoice}
                onChange={(e) =>
                  dispatch({
                    type: "setProjectType",
                    projectType: e.target.value as ProjectType | "auto",
                  })
                }
                className="rounded-md border border-zinc-300 bg-white px-2 py-1.5"
              >
                {!result && <option value="auto">Detect automatically</option>}
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {PROJECT_TYPE_LABELS[t]}
                    {result?.projectType === t && result.projectTypeSource !== "user"
                      ? " (detected)"
                      : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                role="switch"
                checked={state.mask}
                onChange={(e) => dispatch({ type: "setMask", mask: e.target.checked })}
                className="size-4 accent-zinc-900"
              />
              Mask contact details
            </label>
            <button
              type="button"
              className={btn}
              onClick={() => setConfirm("clear")}
              disabled={!state.text && !result}
            >
              Clear
            </button>
          </div>
        </header>

        {result && (
          <div className="mx-auto w-full max-w-[1600px] px-4 pt-3">
            <Banner icon={<Info aria-hidden className="size-4 shrink-0" />} tone="info">
              Draft — check every item before sending. BriefReady is not a contract or legal advice.
            </Banner>
            {result.mode === "rules_only" && (
              <Banner icon={<TriangleAlert aria-hidden className="size-4 shrink-0" />} tone="warn">
                Rules-based result: the AI step was off or unavailable, so only vague words, dates,
                amounts and missing decisions were checked. Requirements phrased in other ways may
                be missed.
              </Banner>
            )}
          </div>
        )}

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-4">
          {isDesktop ? (
            <div className="grid grid-cols-[30fr_35fr_35fr] gap-6">
              <div>{request}</div>
              <div>{review}</div>
              <Tabs.Root
                value={tab === "questions" ? "questions" : "brief"}
                onValueChange={(v) => setTab(v as Tab)}
              >
                <Tabs.List aria-label="Brief and questions" className={tabList}>
                  <Tabs.Trigger value="brief" className={tabTrigger}>
                    Brief
                  </Tabs.Trigger>
                  <Tabs.Trigger value="questions" className={tabTrigger}>
                    Questions{result ? ` (${result.questions.length})` : ""}
                  </Tabs.Trigger>
                </Tabs.List>
                <Tabs.Content value="brief" className="pt-4">
                  {brief}
                </Tabs.Content>
                <Tabs.Content value="questions" className="pt-4">
                  {questions}
                </Tabs.Content>
              </Tabs.Root>
            </div>
          ) : (
            <Tabs.Root value={tab} onValueChange={(v) => setTab(v as Tab)}>
              <Tabs.List aria-label="Sections" className={tabList}>
                <Tabs.Trigger value="request" className={tabTrigger}>
                  Request
                </Tabs.Trigger>
                <Tabs.Trigger value="review" className={tabTrigger}>
                  Review
                </Tabs.Trigger>
                <Tabs.Trigger value="brief" className={tabTrigger}>
                  Brief
                </Tabs.Trigger>
                <Tabs.Trigger value="questions" className={tabTrigger}>
                  Questions
                </Tabs.Trigger>
              </Tabs.List>
              <Tabs.Content value="request" className="pt-4">
                {request}
              </Tabs.Content>
              <Tabs.Content value="review" className="pt-4">
                {review}
              </Tabs.Content>
              <Tabs.Content value="brief" className="pt-4">
                {brief}
              </Tabs.Content>
              <Tabs.Content value="questions" className="pt-4">
                {questions}
              </Tabs.Content>
            </Tabs.Root>
          )}
        </main>

        <footer className="mx-auto w-full max-w-[1600px] px-4 pb-6 text-xs text-zinc-600">
          Nothing is sent to anyone for you. Drafts are saved only in this browser.{" "}
          <Link href="/privacy" className="underline">
            Privacy &amp; AI use
          </Link>
        </footer>
      </div>

      {result && <PrintBrief result={result} />}

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2"
      >
        {toast && (
          <span className="rounded-md bg-zinc-900 px-3 py-2 text-sm text-white shadow">
            {toast}
          </span>
        )}
      </div>

      <AlertDialog.Root open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 bg-black/40" />
          <AlertDialog.Content className={dialogBox}>
            <AlertDialog.Title className="text-lg font-semibold">
              {confirm === "clear" ? "Clear everything?" : "Analyse again?"}
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm text-zinc-700">
              {confirm === "clear"
                ? "This removes the request, the review and your edits from this browser."
                : "A new analysis replaces the current review, and your edits to it will be lost."}
            </AlertDialog.Description>
            <div className="mt-4 flex justify-end gap-2">
              <AlertDialog.Cancel className={btn}>Cancel</AlertDialog.Cancel>
              <AlertDialog.Action
                className={btnPrimary}
                onClick={() => {
                  if (confirm === "clear") {
                    try {
                      localStorage.removeItem(DRAFT_KEY);
                    } catch {}
                    dispatch({ type: "clear" });
                    setTab("request");
                  } else runAnalysis();
                }}
              >
                {confirm === "clear" ? "Clear" : "Analyse again"}
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>

      <Dialog.Root open={manualCopy !== null} onOpenChange={(o) => !o && setManualCopy(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40" />
          <Dialog.Content className={dialogBox}>
            <Dialog.Title className="text-lg font-semibold">Copy this text</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-zinc-700">
              Your browser blocked automatic copying. Select the text below and copy it.
            </Dialog.Description>
            <textarea
              readOnly
              value={manualCopy ?? ""}
              rows={12}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-3 w-full rounded-md border border-zinc-300 p-2 font-mono text-xs"
            />
            <div className="mt-3 flex justify-end">
              <Dialog.Close className={btn}>Done</Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

const tabList = "flex gap-1 border-b border-zinc-200";
const tabTrigger =
  "-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-zinc-600 data-[state=active]:border-zinc-900 data-[state=active]:text-zinc-900";
const dialogBox =
  "fixed left-1/2 top-1/2 w-[min(92vw,32rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-5 shadow-xl";

function Banner({
  icon,
  tone,
  children,
}: {
  icon: React.ReactNode;
  tone: "info" | "warn";
  children: React.ReactNode;
}) {
  const cls =
    tone === "warn"
      ? "border-amber-400 bg-amber-50 text-amber-950"
      : "border-zinc-300 bg-zinc-50 text-zinc-800";
  return (
    <p
      role={tone === "warn" ? "alert" : undefined}
      className={`mb-2 flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${cls}`}
    >
      {icon}
      <span>{children}</span>
    </p>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="pt-2 text-sm text-zinc-600">{children}</p>;
}

/** Print / Save PDF view: a clean read-only brief (screen UI is hidden when printing). */
function PrintBrief({ result }: { result: AnalysisResult }) {
  const open = toBeConfirmed(result.items);
  return (
    <article className="hidden text-sm print:block">
      <h1 className="text-2xl font-bold">
        Project brief — {PROJECT_TYPE_LABELS[result.projectType]}
      </h1>
      <p className="mb-4 italic">
        Draft generated with BriefReady. Items marked TBC need client confirmation.
      </p>
      {result.brief.map((s) => (
        <section key={s.id} className="mb-3 break-inside-avoid">
          <h2 className="text-base font-semibold">{s.title}</h2>
          <ul className="list-disc pl-5">
            {s.fields.map((f) => (
              <li key={f.id}>
                {f.label}: {f.value ?? <strong>TBC</strong>}
                {f.value === null && f.clientSaid ? ` (client said: “${f.clientSaid}”)` : ""}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {result.checklist.length > 0 && (
        <section className="mb-3">
          <h2 className="text-base font-semibold">Deliverables checklist</h2>
          <ul className="pl-1">
            {result.checklist.map((c) => (
              <li key={c.id}>
                {c.confirmed ? "☑" : "☐"} {c.text}
                {c.confirmed ? "" : " — TBC"}
              </li>
            ))}
          </ul>
        </section>
      )}
      {open.length > 0 && (
        <section>
          <h2 className="text-base font-semibold">To be confirmed</h2>
          <ul className="list-disc pl-5">
            {open.map((i) => (
              <li key={i.id}>{i.statement}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
