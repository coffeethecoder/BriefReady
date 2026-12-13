# Architecture

One page, two API routes (`/api/analyze`, `/api/reply`), no database, no accounts. Next.js 16 (App Router), React 19, TypeScript strict, Tailwind 4.

## Request flow

1. The browser posts `{ text, mask, projectTypeOverride }` to `POST /api/analyze`.
2. The route checks the per-IP rate limit and validates the body with Zod.
3. `analyze()` (`lib/pipeline/index.ts`) runs the pipeline and returns an `AnalysisResult` with `Cache-Control: no-store`. Nothing is stored. The logger can only write `{route, ms, status, mode, itemCount, errorCode}`.
4. The browser keeps the result in a reducer (`state/store.ts`) and saves a draft to `localStorage` (`briefready:draft:v1`). Edits rerun the last three steps on the client (`lib/pipeline/derive.ts`), with no server call.

## Pipeline (`lib/pipeline`, pure functions, unit-tested)

| Step      | File                        | What it does                                                                                                                                                                                                                                     |
| --------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| prepare   | `prepare.ts`                | Length check (20–10,000), optional masking of emails/phones, sentence split, and a normaliser (NFKC, lowercase, straight quotes, plain dashes, single spaces) with an index map back to the original text.                                       |
| rules     | `rules.ts`                  | Vague-word lexicon (time, style, usability, quantity, hedges, scope, budget, responsibility), "like X" references, money (exact vs approximate vs no currency), counts, dates with chrono-node (absolute vs relative), festival deadlines.       |
| model     | `lib/llm/*`                 | Optional. Any OpenAI-compatible chat API (free Gemini or OpenRouter). Request sent inside `<request>` tags as data; reply parsed as JSON and checked item by item. Runs in parallel with the rules (`Promise.allSettled`). Failure → `null`.     |
| type      | `projectType.ts`            | Keyword classifier (website, mobile app, branding/design, content marketing, other), unless the model or the user sets it.                                                                                                                       |
| verify    | `verify.ts`                 | **H1:** confirmed/unclear items must quote the request exactly (normalised), or they are dropped. **H3:** confirmed items with a vague word inside become unclear. Rule hits not covered by a kept item are added. Same-category overlaps merge. |
| gaps      | `gaps.ts`                   | Per-project-type checklist (`lib/data/decisions.ts`): each decision not mentioned becomes a _missing_ item. Model "missing" items that contradict a stated item are removed.                                                                     |
| brief     | `brief.ts`                  | **H2:** brief fields and checklist filled only from confirmed items; unclear text appears only as "client said", and everything else reads _To be confirmed_. User edits survive rebuilds.                                                       |
| questions | `questions.ts`              | Up to 7 questions from unclear and missing items, blocking first, one per decision, friendly or formal tone, from `lib/data/questionTemplates.ts`.                                                                                               |
| export    | `export.ts`                 | Brief as Markdown or plain text; questions as email or chat.                                                                                                                                                                                     |
| reply     | `reply.ts`, `applyReply.ts` | Client-reply step (below).                                                                                                                                                                                                                       |

Both routes share one guarded model caller per server instance (`sharedChat()`), so the per-minute cap and the 3-failure pause count every model call. If the model is off, fails, takes over 5 s, is over its per-minute cap, or is paused after 3 failures in a row (60 s), the same pipeline runs with `modelItems = null` (**rules-only mode**, H8) and the Review panel shows a quiet note: "Checked by rules."

## Client-reply step (`POST /api/reply`)

When the client answers the questions, the user pastes the reply into the Questions tab.

1. The browser sends the reply, the open (unclear/missing) points and the order the questions were copied in. Contact details are masked first if **Mask contact details** is on.
2. Three matchers propose "this reply text answers that point", most reliable first: **numbered answers** ("2. ₹30,000, fixed" → question 2), the **model** (if configured, same 5 s guarded caller as the analysis, reply sent inside `<reply>` tags as data), and the **rules engine** run on the reply (an amount, date or count answers the point with the same decision; the catch-all `other` decision never matches).
3. `verifyReply` keeps a proposal only if its quote is exact text from the reply (hard rule 1) and the point is still open; the first proposal per point wins. A quote containing a vague word keeps the point **Unclear** (hard rule 3).
4. The browser applies the answers (`applyReply.ts`, no rules engine in the bundle): confirmed points take the client's words as their statement and show "Client replied: …"; then gaps → brief → questions rerun, so the brief fills in and answered questions drop off. The reply is saved only in the browser draft.

## Why rules + optional model + verifier

- **Rules are free, instant and predictable.** They catch the vague words, amounts and dates that cause most scope disputes, and give a usable result with no API.
- **A model is better at recognising requirements** ("book a pickup, pay online and track their order"), but it can invent or paraphrase. So it only _proposes_ items.
- **The verifier makes the core rule hold for both:** nothing is confirmed without a quote that is really in the request, and vague wording can't be confirmed. The brief is built from verified, confirmed items only.

## Data model (`lib/types.ts`)

- `ReviewItem`: `{ id, category, label: confirmed | unclear | missing, statement, quote, span, reason, decisionKey, source: model | rules | checklist, editedByUser, dismissed, userNote? }`. `span` indexes into `displayText`.
- `AnalysisResult`: `{ displayText, masked, projectType, projectTypeSource, items, brief, checklist, questions, mode: full | rules_only, stats }`.
- Static data: `lexicon.ts` (vague terms per kind), `decisions.ts` (checklist per project type with hints), `questionTemplates.ts`, `samples.ts`.

## UI (`components/`)

Desktop (≥ 1024 px): three columns, Request | Review | Brief & Questions (tabs). Mobile: four tabs. Radix UI for tabs, menus and dialogs; native `<select>` and checkbox elsewhere. Labels always use text + icon + mark style (solid ✓ underline for confirmed, dashed ? for unclear). Review cards and request marks highlight each other on hover/focus.

## Security (spec §14)

Zod validation and length limits on the server; rate limit per IP (in memory); allow-list logger; no `dangerouslySetInnerHTML`; `Cache-Control: no-store`; CSP, `X-Content-Type-Options`, `Referrer-Policy` and `X-Frame-Options` headers in `next.config.ts`; the model key, if any, stays in server env; Dependabot for npm.
