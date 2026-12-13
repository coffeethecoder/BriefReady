"use client";

import Link from "next/link";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import { ClipboardList, ArrowRight, Info, MessageSquareText, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { SAMPLES } from "@/lib/data/samples";
import { toBeConfirmed } from "@/lib/pipeline/brief";
import {
  PROJECT_TYPE_LABELS,
  type AnalysisResult,
  type Label,
  type ProjectType,
} from "@/lib/types";
import { parseDraft } from "@/state/draft";
import type { ReplyAnswer } from "@/lib/pipeline/applyReply";
import { DRAFT_KEY, draftOf, hasUserEdits, initialState, reducer } from "@/state/store";
import { BriefPanel } from "./BriefPanel";
import {
  LABEL_META,
  LabelBadge,
  StepBadge,
  btn,
  btnGhost,
  btnPrimary,
  card,
  input,
} from "./LabelBadge";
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
  // Info screen first; the desk once you start (or straight away if a draft is saved).
  const [chosenView, setView] = useState<"intro" | "desk" | null>(null);
  const isDesktop = useIsDesktop();
  const restored = useRef(false);
  const { result } = state;
  const view = chosenView ?? (state.text || result ? "desk" : "intro");

  // Drafts live only in this browser (H5). Restore once, then save on change (debounced).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      const saved = parseDraft(raw);
      if (saved) dispatch({ type: "restore", state: saved });
      else if (raw) {
        // Corrupt or old-format draft: drop it and say so, rather than crash.
        localStorage.removeItem(DRAFT_KEY);
        dispatch({ type: "analyzeError", error: { code: "draft_invalid" } });
      }
    } catch {
      /* storage blocked: start empty */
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

  // Client-reply step: the server matches the reply to open points and checks every quote
  // against the reply; the browser applies the answers and reruns gaps → brief → questions.
  const applyClientReply = async (): Promise<string> => {
    if (!result) return "";
    const open = result.items.filter((i) => !i.dismissed && i.label !== "confirmed");
    const questionText = new Map(result.questions.map((q) => [q.itemId, q.text]));
    const sent = result.questions.filter((q) => q.text.trim()); // same order as the copied email
    try {
      const res = await fetch("/api/reply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reply: state.replyText,
          mask: state.mask,
          open: open.slice(0, 80).map((i) => ({
            id: i.id,
            decisionKey: i.decisionKey,
            statement: i.statement.slice(0, 300),
            question: questionText.get(i.id)?.slice(0, 500),
          })),
          questionItemIds: sent.slice(0, 20).map((q) => q.itemId),
        }),
      });
      const body = await res.json().catch(() => ({ error: "internal" }));
      if (!res.ok)
        return body.error === "rate_limited"
          ? `Too many requests in a minute. Try again in ${body.retryAfterSec ?? 60} seconds.`
          : "Couldn't read the reply. Please try again.";
      const answers = body.answers as ReplyAnswer[];
      if (!answers.length)
        return "The reply didn't clearly answer any open point, so nothing changed.";
      dispatch({ type: "applyReply", answers });
      const n = (l: string) => answers.filter((a) => a.label === l).length;
      const [yes, vague] = [n("confirmed"), n("unclear")];
      return [
        yes && `${yes} point${yes > 1 ? "s" : ""} confirmed`,
        vague && `${vague} still unclear (the reply was vague)`,
      ]
        .filter(Boolean)
        .join(", ")
        .concat(". Each one quotes the reply; check them in Review.");
    } catch {
      return "Couldn't reach the server. Check your connection and try again.";
    }
  };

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
  const loadSample = (text: string) => {
    dispatch({ type: "setText", text });
    dispatch({ type: "editRequest" });
    setTab("request");
    focusLater("#request-text");
  };
  // Record view switches in history, so the browser's Back button returns to the previous
  // screen instead of leaving BriefReady.
  const go = (next: "intro" | "desk") => {
    history.replaceState({ view }, "");
    history.pushState({ view: next }, "", next === "desk" ? "#desk" : location.pathname);
    setView(next);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const onPop = (e: PopStateEvent) => setView(e.state?.view ?? null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const start = (text?: string) => {
    go("desk");
    if (text) loadSample(text);
    else focusLater("#request-text");
  };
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

  const options = (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <label className="flex items-center gap-2 text-sm font-medium text-stone-800">
        Project type
        <select
          value={result ? result.projectType : state.projectTypeChoice}
          onChange={(e) =>
            dispatch({
              type: "setProjectType",
              projectType: e.target.value as ProjectType | "auto",
            })
          }
          className={input}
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
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-stone-800">
        <input
          type="checkbox"
          role="switch"
          checked={state.mask}
          onChange={(e) => dispatch({ type: "setMask", mask: e.target.checked })}
          className="size-4 accent-ink"
        />
        Mask contact details
      </label>
    </div>
  );
  const request = (
    <RequestPanel
      state={state}
      dispatch={dispatch}
      options={options}
      onAnalyze={onAnalyze}
      onShowItem={showItem}
    />
  );
  const review = <ReviewPanel state={state} dispatch={dispatch} onShowInRequest={showInRequest} />;
  const brief = result ? (
    <BriefPanel result={result} dispatch={dispatch} onCopy={copy} />
  ) : (
    <Empty icon={<ClipboardList aria-hidden className="size-6" />}>
      The brief appears here after analysis, filled only from confirmed points.
    </Empty>
  );
  const questions = result ? (
    <QuestionsPanel
      result={result}
      tone={state.tone}
      replyText={state.replyText}
      dispatch={dispatch}
      onCopy={copy}
      onApplyReply={applyClientReply}
    />
  ) : (
    <Empty icon={<MessageSquareText aria-hidden className="size-6" />}>
      Up to 7 questions for the client appear here after analysis.
    </Empty>
  );

  return (
    <>
      <div className="flex min-h-full flex-col print:hidden">
        <header className="border-b-4 border-double border-ink">
          <div className="mx-auto max-w-[1600px] px-4">
            <div className="flex flex-wrap justify-between gap-x-4 border-b border-ink/30 py-1.5 font-mono text-xs uppercase tracking-[0.14em] text-stone-700">
              <span>The client-request desk</span>
              <span>No sign-in · Nothing stored · Free</span>
            </div>
            <div className="flex flex-wrap items-end gap-x-5 gap-y-3 py-3">
              <div className="mr-auto">
                <h1 className="font-display text-4xl font-bold leading-none tracking-tight sm:text-5xl">
                  Brief<span className="italic text-pen">Ready</span>
                </h1>
                <p className="mt-1 font-display text-base italic text-stone-700">
                  Client request in, checked brief and questions out.
                </p>
              </div>
              {view === "desk" ? (
                <>
                  <button type="button" className={btnGhost} onClick={() => go("intro")}>
                    How it works
                  </button>
                  <label className="flex items-center gap-2 text-sm font-medium text-stone-800">
                    <span className="sr-only sm:not-sr-only">Try a sample</span>
                    <select
                      value=""
                      onChange={(e) => {
                        const s = SAMPLES.find((x) => x.id === e.target.value);
                        if (s) loadSample(s.text);
                      }}
                      className={input}
                    >
                      <option value="">Choose a sample…</option>
                      {SAMPLES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className={btn}
                    onClick={() => setConfirm("clear")}
                    disabled={!state.text && !result}
                  >
                    Clear
                  </button>
                </>
              ) : (
                <button type="button" className={btn} onClick={() => start()}>
                  Open the desk <ArrowRight aria-hidden className="size-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {view === "intro" ? (
          <Intro
            onTry={() => start(SAMPLES.find((x) => x.id === "bakery-website")!.text)}
            onStart={() => start()}
          />
        ) : (
          <>
            {result && (
              <div className="mx-auto w-full max-w-[1600px] px-4 pt-4">
                <Banner icon={<Info aria-hidden className="size-4 shrink-0" />}>
                  Draft — check every item before sending. BriefReady is not a contract or legal
                  advice.
                </Banner>
              </div>
            )}

            <p aria-live="polite" className="sr-only">
              {announcement}
            </p>

            <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-4">
              {isDesktop ? (
                <div className="grid grid-cols-[minmax(0,30fr)_minmax(0,35fr)_minmax(0,35fr)] items-start gap-6 pt-3">
                  <div className={card}>{request}</div>
                  <div className={card}>{review}</div>
                  <Tabs.Root
                    value={tab === "questions" ? "questions" : "brief"}
                    onValueChange={(v) => setTab(v as Tab)}
                    className={card}
                  >
                    <div className="flex items-end gap-2">
                      <StepBadge n={3} />
                      <Tabs.List aria-label="Brief and questions" className={tabList}>
                        <Tabs.Trigger value="brief" className={tabTrigger}>
                          Brief
                        </Tabs.Trigger>
                        <Tabs.Trigger value="questions" className={tabTrigger}>
                          Questions{result ? ` (${result.questions.length})` : ""}
                        </Tabs.Trigger>
                      </Tabs.List>
                    </div>
                    <Tabs.Content value="brief" className="mt-4">
                      {brief}
                    </Tabs.Content>
                    <Tabs.Content value="questions" className="mt-4">
                      {questions}
                    </Tabs.Content>
                  </Tabs.Root>
                </div>
              ) : (
                <Tabs.Root value={tab} onValueChange={(v) => setTab(v as Tab)}>
                  <Tabs.List aria-label="Sections" className={`${tabList} grid w-full grid-cols-4`}>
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
                  <Tabs.Content value="request" className={`mt-6 ${card}`}>
                    {request}
                  </Tabs.Content>
                  <Tabs.Content value="review" className={`mt-6 ${card}`}>
                    {review}
                  </Tabs.Content>
                  <Tabs.Content value="brief" className={`mt-6 ${card}`}>
                    {brief}
                  </Tabs.Content>
                  <Tabs.Content value="questions" className={`mt-6 ${card}`}>
                    {questions}
                  </Tabs.Content>
                </Tabs.Root>
              )}
            </main>
          </>
        )}

        <footer className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-center gap-1.5 border-t border-ink/30 px-4 py-6 font-mono text-xs text-stone-700">
          <ShieldCheck aria-hidden className="size-4 text-ink" />
          Nothing is sent to anyone for you. Drafts are saved only in this browser.{" "}
          <Link href="/privacy" className="font-medium text-pen underline underline-offset-2">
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
          <span className="stamp bg-sheet! px-3! py-1! text-sm! text-ink shadow-lg">{toast}</span>
        )}
      </div>

      <AlertDialog.Root open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 bg-ink/40" />
          <AlertDialog.Content className={dialogBox}>
            <AlertDialog.Title className="text-lg font-display text-xl font-semibold">
              {confirm === "clear" ? "Clear everything?" : "Analyse again?"}
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm text-stone-700">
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
                    setView("desk");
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
          <Dialog.Overlay className="fixed inset-0 bg-ink/40" />
          <Dialog.Content className={dialogBox}>
            <Dialog.Title className="font-display text-xl font-semibold">
              Copy this text
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-stone-700">
              Your browser blocked automatic copying. Select the text below and copy it.
            </Dialog.Description>
            <textarea
              readOnly
              value={manualCopy ?? ""}
              rows={12}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-3 w-full rounded-[3px] border-[1.5px] border-ink/70 bg-sheet p-2 font-mono text-xs"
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

// Folder tabs: the active one joins the page below it.
const tabList = "flex gap-1 border-b-[1.5px] border-ink";
const tabTrigger =
  "-mb-[1.5px] whitespace-nowrap rounded-t-[4px] border-[1.5px] border-transparent px-1.5 py-1.5 font-display text-sm font-semibold sm:px-4 sm:text-base text-stone-700 transition hover:text-ink data-[state=active]:border-ink data-[state=active]:border-b-sheet data-[state=active]:bg-sheet data-[state=active]:text-ink";
const dialogBox =
  "sheet fixed left-1/2 top-1/2 w-[min(92vw,32rem)] -translate-x-1/2 -translate-y-1/2 rounded-[2px] p-6";

function Banner({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="mb-2 flex items-start gap-2 border-[1.5px] border-dashed border-pen/60 px-4 py-2.5 text-sm text-ink">
      {icon}
      <span>{children}</span>
    </p>
  );
}

function Empty({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 border-[1.5px] border-dashed border-ink/30 px-6 py-10 text-center text-sm text-stone-700">
      <span className="grid size-11 place-items-center rounded-full border-[1.5px] border-pen text-pen">
        {icon}
      </span>
      {children}
    </div>
  );
}

/** First-visit intro: what BriefReady does, shown until the first analysis (one page, no landing route). */
function Intro({ onTry, onStart }: { onTry: () => void; onStart: () => void }) {
  return (
    <section
      aria-labelledby="intro-h"
      className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-x-14 gap-y-10 px-4 pb-12 pt-12 lg:grid-cols-[1.1fr_1fr]"
    >
      <div>
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-pen">
          For freelancers and small studios
        </p>
        <h2
          id="intro-h"
          className="mt-3 font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl"
        >
          Clients send <em className="text-pen">vibes</em>.
          <br />
          You need a{" "}
          <span className="underline decoration-pen decoration-[5px] underline-offset-[8px]">
            brief
          </span>
          .
        </h2>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-800">
          Paste a client&apos;s message. BriefReady marks every point <strong>Confirmed</strong>,{" "}
          <strong>Unclear</strong> or <strong>Missing</strong>, quoting the client&apos;s own words,
          then drafts the brief and the questions to send back.{" "}
          <strong className="font-display italic">No quote, no claim.</strong>
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button type="button" className={btnPrimary} onClick={onTry}>
            Try the bakery example
          </button>
          <button type="button" className={btn} onClick={onStart}>
            Paste your own request <ArrowRight aria-hidden className="size-4" />
          </button>
        </div>
      </div>
      <Specimen />
      <ol className="grid gap-6 border-t-[1.5px] border-ink pt-6 sm:grid-cols-3 lg:col-span-2">
        {HOW.map(([title, text], n) => (
          <li key={title} className="flex gap-3">
            <span aria-hidden className="font-display text-4xl italic leading-none text-pen">
              {n + 1}.
            </span>
            <span>
              <span className="block font-display text-xl font-semibold">{title}</span>
              <span className="text-sm leading-relaxed text-stone-800">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const HOW: [string, string][] = [
  ["Paste the message", "Straight from chat or email. Mask phone numbers and emails if you like."],
  [
    "Check the markup",
    "Every point is stamped Confirmed, Unclear or Missing, with the client's words quoted. Relabel or edit anything.",
  ],
  [
    "Send the questions",
    "Copy up to 7 questions as an email or chat message. When the client answers, paste their reply and the brief fills in.",
  ],
];

const NOTES: [Label, string][] = [
  ["confirmed", "5 pages, in writing. Fine."],
  ["unclear", "modern how? ask for sites they like"],
  ["unclear", "around 25k: fixed or flexible?"],
  ["missing", "who hosts it? not said"],
];

/** A marked-up example request, like a page from the editor's desk. */
function Specimen() {
  const mark = (label: Label, text: string) => (
    <span className={`underline decoration-2 underline-offset-4 ${LABEL_META[label].mark}`}>
      {text}
    </span>
  );
  return (
    <figure className="sheet taped mx-auto w-full max-w-lg rotate-[0.6deg] rounded-[2px]">
      <figcaption className="px-5 pt-4 font-mono text-[0.7rem] uppercase tracking-[0.14em] text-stone-700">
        Fig. 1: a client request, marked up
      </figcaption>
      <blockquote className="pad mx-5 mt-2 text-[0.95rem] text-ink">
        Hi! I run a small bakery in Pune. Need a website with {mark("confirmed", "5 pages")}. Should
        look {mark("unclear", "clean and modern")}. Need it before Diwali. Budget{" "}
        {mark("unclear", "around 25k")}.
      </blockquote>
      <ul className="flex flex-col gap-1.5 px-5 pb-5 pt-4">
        {NOTES.map(([label, note]) => (
          <li key={note} className="flex items-center gap-3">
            <span className="w-28 shrink-0">
              <LabelBadge label={label} />
            </span>
            <span className="font-hand text-xl leading-tight text-pen">{note}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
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
