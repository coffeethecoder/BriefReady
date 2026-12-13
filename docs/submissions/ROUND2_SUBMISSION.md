# BriefReady — Round 2 submission

CodeAstra India 2026 · Round 2 "The Build" · Team Coffee (solo) · 5–8 Dec 2026

| Item                   | Link                                                  |
| ---------------------- | ----------------------------------------------------- |
| Working project        | https://brief-ready-five.vercel.app (no sign-in)      |
| Source code repository | https://github.com/coffeethecoder/BriefReady (public) |
| Eval results           | `eval/results/` in the repository                     |
| Build history          | `docs/CHANGELOG.md`, `docs/DECISIONS.md`, git log     |

**Try it in 30 seconds:** open the link → "Try a sample" → pick _Bakery website_ → **Analyse request**. Hover a review card to see its quote underlined in the request; open the **Brief** and **Questions** tabs; use **Copy as email**.

## Screenshots

![Info screen: what BriefReady does, with a marked-up example](../screenshots/info.jpg)

![Workspace after analysing the bakery sample: request with marks, review with stamped items, brief](../screenshots/desk.jpg)

![Questions tab: up to 7 questions, blocking first, copyable as email or chat](../screenshots/questions.jpg)

## 1. What BriefReady does

A freelancer pastes one client project request from chat or email. In about a second BriefReady shows:

- the **original request**, with every phrase the review relies on underlined (solid ✓ = confirmed, dashed ? = unclear);
- a **review** of the request where each point is **Confirmed**, **Unclear** or **Missing**, grouped into 8 categories, and every confirmed or unclear point quotes the request;
- an **editable brief and deliverables checklist** filled **only** from confirmed points, with everything else marked _To be confirmed_;
- **up to 7 prioritised questions** for the client, friendly or formal, copyable as an email or a chat message.

Core rule from the Round 1 plan, now enforced in code: **no citation, no claim.**

## 2. Completed features

**Analysis**

- Paste box (20–10,000 characters) with a character count, 6 sample requests, a privacy note and a _Mask contact details_ switch (emails and phone numbers → `[email]`, `[phone]`).
- Rules engine: 134 vague terms in 10 kinds (time, relative time, style, usability, vague tech, quantity, hedges, scope, budget, responsibility), "like Uber"-style references, money (exact, approximate, or with no currency stated), counts, absolute vs relative dates (chrono-node), festival deadlines ("before Diwali"), and a first Hinglish term ("jaldi").
- Project-type detection (website, mobile app, branding/design, content marketing, other), which the user can override.
- **Quote verifier:** a confirmed or unclear item must quote the request exactly (after normalising quotes, dashes, case and spaces), or it is dropped. A "confirmed" quote containing a vague word becomes unclear.
- **Decision-gap checklists** for 4 project types (37 decisions: 7 common + 7–10 per type). Each decision the request doesn't mention becomes a _Missing_ item with a reason.
- **Optional free AI step** (Google Gemini or any OpenRouter model, through an OpenAI-compatible API). It runs in parallel with the rules (deployed with `gemini-3.5-flash-lite`), and its items pass through the same verifier. If it fails or takes over 5 seconds, the user gets the rules-only result straight away with a quiet "Checked by rules" note. Per-instance limits protect the free quota: at most 10 model calls a minute, and a 60-second pause after 3 failures in a row.

**Review and editing**

- An info screen explains BriefReady with a marked-up example, then opens the workspace: three linked panels on desktop (Request | Review | Brief & Questions) and four tabs on mobile.
- Two-way highlighting: hovering or focusing a review card outlines its words in the request; selecting underlined words jumps to the card.
- Filter by label; category groups with counts.
- Change any label (confirming asks _what_ was confirmed and, optionally, how), edit a statement, dismiss or restore. Every change shows _edited by you_.
- Edits rerun gaps → brief → questions instantly in the browser, without a server call. Changing the project type updates the missing items.

**Output**

- Brief with sections and fields (_To be confirmed_ chips, "client said" notes for unclear items), deliverables checklist, and a To be confirmed list.
- Copy the brief as Markdown or plain text; print / save as PDF (separate print layout).
- Up to 7 questions, blocking first, one per decision; tone toggle; edit, reorder, delete, add; copy as email or chat. A manual-copy dialog appears if the clipboard is blocked.

**Trust, privacy and safety**

- Nothing is stored on the server and request text is never logged (allow-list logger, spy-tested). Drafts stay in the browser (`localStorage`) with a Clear button.
- Prompt-injection handling: the request is sent as data inside `<request>` tags, and invented quotes are dropped by the verifier (tested with two injection requests).
- Zod validation, length limits, per-IP rate limit, `Cache-Control: no-store`, CSP and other security headers, no `dangerouslySetInnerHTML`, Dependabot, `npm audit` clean.
- Labels always use text + icon + mark style, never colour alone. Keyboard-usable with visible focus; reduced-motion respected; live-region announcements.
- "Draft — check every item before sending" banner; privacy & AI-use page.

## 3. Technology and implementation

| Layer     | Choice                                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router), React 19, TypeScript strict                                                        |
| UI        | Tailwind CSS 4, Radix UI (tabs, menus, dialogs), lucide-react icons                                         |
| Logic     | Pure TypeScript pipeline in `lib/pipeline`; chrono-node for dates; Zod for validation                       |
| AI (opt.) | Any OpenAI-compatible chat API via `fetch` (free Gemini or OpenRouter). No SDK, no paid API.                |
| API       | One route, `POST /api/analyze`; stateless, no database                                                      |
| Tests     | Vitest (90 unit tests), Playwright (5 end-to-end tests on a production build), `npm run eval` (22 requests) |
| Hosting   | Vercel (free tier), GitHub                                                                                  |

**Pipeline** (all steps are pure functions with unit tests):

1. **Prepare:** length check, optional masking, sentence split, and a normaliser with an index map back to the original text, so every quote has an exact position.
2. **Rules ‖ model:** the rules engine and the optional model run in parallel (`Promise.allSettled`).
3. **Verify:** quotes checked against the request; vague confirmed items downgraded; rule findings the model missed are added; overlaps merged.
4. **Gaps:** the project type's checklist adds _Missing_ items.
5. **Brief:** built from confirmed items only. A property test over 300 random item sets checks that no unclear or missing text ever reaches a brief field.
6. **Questions:** up to 7, ranked blocking → quality → nice-to-have.

**Evaluation (22 requests):**

| Metric                  | Rules only     | With Gemini (5 s cap)   | R2 target  |
| ----------------------- | -------------- | ----------------------- | ---------- |
| Quote verification rate | 100%           | 100%                    | 100%       |
| Invented facts          | 0 (1 reviewed) | 0 (1 reviewed)          | ≤ 1 per 10 |
| Missing-decision recall | 96.7%          | 100%                    | ≥ 70%      |
| Unclear recall          | 86.7%          | 88.9%                   | ≥ 75%      |
| False "confirmed"       | 0%             | 4.4%                    | ≤ 10%      |
| Confirmed recall        | 30.9%          | **77.9%**               | —          |
| Latency p95             | 25 ms          | 5.0 s (cap; then rules) | < 20 s     |

With Gemini on, 6 of 22 calls hit a free-tier 503 or the 5 s cap and fell back to rules; the numbers include those fallbacks.

The test set is the 6 spec samples plus 16 synthetic edge cases (all-specific, all-vague, bullets, emoji, Hinglish, a long email, repeated phrases, two prompt injections, near-empty, relative dates, hedges, acceptance criteria), each with hand-written expected labels.

## 4. Changes from the original plan

| Round 1 plan                                                                   | What changed, and why                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A paid language model (e.g. Claude Sonnet) proposes items alongside the rules. | **Rules-first, no paid API.** To keep the product free to run, the rules engine does all the work by default. An optional free model (Gemini or OpenRouter) can be switched on with an environment variable. The verifier, gaps, brief and questions are the same in both modes.          |
| Model output via a forced JSON-schema tool call.                               | The model is asked for one JSON object, which is parsed and checked item by item (bad items dropped, not the whole reply). Free models differ in tool-call support, and current Claude models reject forced tool calls, so this is more portable.                                         |
| Provider chosen for API terms that don't train on inputs.                      | Free tiers may keep submitted text. The privacy page says so plainly, and contact masking is available.                                                                                                                                                                                   |
| "If the model fails" banner; 20 s model timeout.                               | A **5 s** timeout with an instant rules-only fallback, shown as a quiet "Checked by rules" note rather than a warning banner (Gemini answers in about 3 s).                                                                                                                               |
| Interviews, survey and 40+ real labelled requests before the build.            | **Not done yet.** Round 2 uses 22 synthetic and sample requests with hand-written gold labels. Real, consented requests and user tests move to Round 3. Two gold labels differ from the spec samples on purpose: a vaguely mentioned decision is _unclear_, not _missing_ (DECISIONS.md). |
| Deploy to Vercel in Phase 1.                                                   | Deployed at the end of Round 2 instead; all tests run against a production build locally.                                                                                                                                                                                                 |
| Vague-term lexicon of about 80 terms; Hinglish as a stretch goal.              | 134 terms. The first Hinglish term ("jaldi") was added from an eval failure.                                                                                                                                                                                                              |
| —                                                                              | **Added:** confirming an item asks what was confirmed (so "Budget: not stated" can't enter the brief); a separate print layout; a manual-copy fallback; security headers.                                                                                                                 |
| axe accessibility test (E2E test 6).                                           | Moved to Round 3 (task 3.4) with the full accessibility pass.                                                                                                                                                                                                                             |

## 5. Three major improvements for Round 3

**1. Evidence-locked extraction that also finds what _is_ agreed.**
BriefReady never invents a fact (100% verified quotes, 0 invented). Rules alone recognise 30.9% of confirmed requirements; with Gemini it is 77.9%, but about 1 call in 4 on the free tier is slow or fails and falls back to rules. In Round 3 I will tune the prompt with the eval (e.g. a client's question like "can you write the text?" is unclear, not confirmed), run the model several times per request to measure variance, and cut fallbacks by trying a second free model before falling back to rules. Every change is logged with before/after numbers.
_Targets:_ confirmed recall ≥ 85% with the model, false confirmed ≤ 3%, 100% quote verification and 0 invented facts, fallbacks ≤ 1 in 10 calls, p95 ≤ 5 s.

**2. Decision-gap detection measured on real requests, including Hinglish.**
The 96.7% missing-decision recall is on synthetic requests. I will collect 40+ real, consented, anonymised requests and add 20 more edge cases. I will also cut "false missing" items, where a decision is stated but not recognised ("brown and cream" as a style, "A4" as print use). Finally, I will add Hindi/Hinglish and Indian-context wording: "jaldi", "kal tak", lakh/hazaar amounts and more festival dates.
_Targets:_ missing-decision recall ≥ 85% and unclear recall ≥ 85% on real requests; false missing ≤ 1 per 10 requests.

**3. Client-ready questions, validated with users, and a client-reply update.**
Questions are the step that turns the review into action. I will run 5 timed user tests (by hand vs with BriefReady) and refine the question templates from the feedback. I will also add a client-reply step: paste the client's answers, and BriefReady moves matching items from _To be confirmed_ to _Confirmed_, quoting the reply as evidence under the same no-citation rule.
_Targets:_ users rate "I would send these questions as written" ≥ 4/5; time from request to sendable questions under 5 minutes.

## 6. AI and tool disclosure

- **Claude Code** (Anthropic, Claude Opus 5.5) was used as a coding assistant throughout the build: code, tests, docs and the synthetic test set. All work was directed and reviewed by me.
- **At runtime** the product uses no paid AI. The deployed app uses Google Gemini (`gemini-3.5-flash-lite`, free tier) for the optional model step; without a key it runs on rules only.
- Scaffolded with `create-next-app`. Libraries and licences: `docs/DISCLOSURES.md`.
