# Decisions

Dated log of technical decisions, places where the spec was silent, and prompt/lexicon/checklist changes with before/after eval numbers.

## 2026-12-05

### Task 1.3: data files

- **Shared decision keys merged.** Spec §11 lists `core_features` (website, mobile_app), `style_reference` (website, branding_design) and `maintenance` (website, mobile_app) under more than one project type, with slightly different labels. Keys must be unique, so each is listed once with all its project types in `appliesTo` and one combined label (e.g. "Core features (forms, booking, payments, login, user flows…)").
- **`reason` added to `Decision`.** §11 says reasons are shown on missing items and §7.5 uses them, but the §6 `Decision` type had no field for it. Added `reason: string`.
- **Missing reasons and hints written.** §11 gives reasons only for the 7 common decisions, and hints only for `page_count`, `budget` and `deadline_date`. I wrote one-sentence reasons and keyword hints for the rest. They are a first version, to be tuned with the eval (task 3.1).
- **Two extra question templates.** Lexicon kinds `scope-wide` and `responsibility` had no §12 template, so I added `vague:scope` and `vague:responsibility`. `time-relative` reuses `vague:time`, and `tech-vague` reuses `vague:usability`, as §12 groups them.
- **Lexicon categories per kind.** §10 gives no category per kind (except responsibility). Chosen: time and time-relative → dates; style, usability and tech-vague → constraints; quantity and scope-wide → deliverables; hedge → features; budget → budget.
- **Formal question variants written.** §12 gives only the friendly text. Formal variants keep the meaning, use no contractions and start with "Could you please".
- **Near-number terms.** `around`, `about` and `~` carry `nearNumberOnly: true`; the matching itself is done in `rules.ts` (task 1.5).

### Task 1.5: rules engine

- **Absolute vs relative dates by wording.** chrono-node marks values it fills in from the reference date as "certain" (e.g. "next week" has a certain day and month), so certainty alone can't tell absolute from relative dates. A date counts as absolute only if its text has a month name or `d/m` form and a digit, and no relative words (next, within, in, week…). Absolute without a stated year → unclear ("Year not stated.").
- **Frequencies and bare times are not dates.** chrono reads "a month" in "12 posts a month", and "at 10:00 AM", as dates. Both are skipped.
- **Approximate counts are unclear.** Spec §7.2.4 makes every count a confirmed candidate, but §18 expects "Around 12 posts a month" to be unclear. Counts preceded within 3 words by around/approx/about/~/under/max/up to are now unclear ("Approximate number."), the same rule §7.2.3 uses for money.
- **Money regex tightened.** Added `\b` before `rs`/`inr`/`usd`/`eur` (so "hours 5" is not read as "rs 5"), and the match no longer takes a trailing comma or space.
- **Rule hits are de-duplicated.** Overlapping hits of the same category collapse to one (unclear beats confirmed, then the longer span), so rules-only mode doesn't show "next week" twice (lexicon + chrono). A near-number term like "around" directly before a money or count hit is dropped, since that hit already says the amount is approximate.
- **Vague-term decision keys.** time/time-relative → `deadline_date`, style → `style_reference`, budget → `budget`; other kinds → `other`. "like X" → `core_features`.

### Task 1.6: verify, gaps, brief, questions, export

- **Full verifier written now.** §15 splits verify into a rules-only path (1.6) and the model path (2.2). It is one function, so it was written once, with the model-path tests (invented quote, near-miss quote, injection, downgrades, repeated quotes) included now.
- **"Covered" means any overlap.** A rule hit is added as its own item only if no kept item overlaps it, whatever the category (§7.4.5 doesn't say). A long model quote like "online ordering if possible" already covers the "if possible" hedge.
- **Statements for rule items.** Confirmed: the request's own words ("5 pages"), since the brief field label gives context. Unclear with a known decision: `<decision label>: "<quote>"` (e.g. `Budget: "25k"`). Otherwise `"<term>" is not specific`. Missing: `<label>: not stated` (colon added; labels like "SEO work included or not" read badly without it).
- **`questionKey` added to `ReviewItem`** (optional), so an unclear item remembers which vague-term template its question should use.
- **Festival dates keep their lead-in word.** "before Diwali" is quoted, not "Diwali".
- **Questions with `decisionKey: "other"` are not deduplicated.** §7.7 dedupes by decision key, which would collapse every "other" vague term into one question.
- **Long quotes in questions.** If a quote is over 60 characters, the question quotes the vague term instead.
- **Model "missing" items for decisions that don't apply to the project type are removed**, so changing the type updates the missing list.
- **User edits survive rebuilds.** Edited brief fields, checklist entries and questions are kept when gaps/brief/questions rerun; deleted questions are passed as hidden item ids.
- **Known noise, deferred to the eval:** "small" in "a small bakery" is flagged (quantity lexicon). Lexicon changes need before/after eval numbers, so this waits for task 2.7.

### Tasks 1.8, 2.4–2.6: UI

- **Built together.** The three-panel UI (1.8), two-way highlighting and item editing (2.4), client-side reruns (2.5) and browser drafts (2.6) share one state reducer (`state/store.ts`), so they were built and tested as one change.
- **Radix only where keyboard behaviour is hard to get right:** Tabs, DropdownMenu, Dialog and AlertDialog. The sample picker and project-type picker are native `<select>`s, and the mask toggle is a native checkbox with `role="switch"`, which are already accessible. Tooltip and Toggle from §4 weren't needed.
- **Layout switch in JS, not CSS.** ≥ 1024 px renders three columns; below that, one column with four tabs. Picked with `matchMedia` (`useSyncExternalStore`), because the two layouts need different tab sets.
- **Print view.** "Print / Save PDF" prints a separate read-only brief (hidden on screen), since editable textareas print badly.
- **Confirming an item asks what was confirmed.** Marking a _missing_ item as confirmed would otherwise put "Budget: not stated" into the brief, so the confirm form asks for the confirmed statement (required) and how it was confirmed (optional note).
- **Deleting a question hides its item's question** until the next analysis, so regeneration doesn't bring it back. Reordering marks the whole list as the user's.
- **`export const runtime = "nodejs"` removed** from the API route: it is not allowed with `cacheComponents` in Next 16, and Node is the default.
- **`turbopack.root` pinned** to the project folder (a stray `package-lock.json` on the Desktop made Turbopack guess the wrong root).
- **E2E tests run against a production build** on port 3100 (`next build && next start`), with a high rate limit. Next allows only one dev server per folder, and a production build is closer to what judges use.
- **Privacy page added early** (spec 3.6) so the footer link works.
- **Light theme only.** Dark mode is out of scope for Round 2.

### Tasks 2.1–2.3: no paid model API (user decision, 2026-12-05)

- **The product runs rules-only.** The participant decided not to use any paid model API. Tasks 2.1–2.3 (Anthropic call, prompt, schema) are not built, and `@anthropic-ai/sdk` was removed. Every analysis goes through the rules path that the spec already defines as the fallback (H8), so hard rules H1–H3 and the quote verifier are unchanged.
- **Kept the `propose` hook** in `analyze()` (returns `ModelOutput | null`), so a free or local model can be plugged in later without touching verify, gaps, brief or questions.
- **Banner wording.** The rules-only banner said "the AI step was unavailable", which would be wrong on every run. It now says the result is rules-based and that requirements phrased in other ways may be missed. Privacy page updated: the text goes to no AI model or third party.
- **Found before the change, for the record:** Claude Sonnet 5.5 rejects the spec's forced `tool_choice` and `temperature: 0` with a 400; structured outputs (`output_config.format`) would replace both if a Claude model is added later.
- **Env vars removed:** `ANTHROPIC_API_KEY`, `MODEL`, `LLM_TIMEOUT_MS`, `FORCE_RULES_ONLY`.

### Optional free-model adapter (user decision, 2026-12-05)

- **Free model, plugged into the kept `propose` hook.** The participant may add a free Gemini key or a free OpenRouter model, so `lib/llm/client.ts` talks to any OpenAI-compatible `/chat/completions` endpoint with `fetch` (no SDK, no new dependency). It is off unless `LLM_API_KEY` and `LLM_MODEL` are set; `LLM_BASE_URL` defaults to OpenRouter, and Gemini uses `https://generativelanguage.googleapis.com/v1beta/openai`.
- **JSON in the reply instead of a forced tool call.** Free models and the two providers differ in tool and `response_format` support, so the prompt asks for one JSON object (the §7.3.1 prompt with its last line changed, and the §7.3.2 shape written inline). The parser takes the text from the first `{` to the last `}`, so code fences are tolerated.
- **Bad items dropped, not the whole reply.** §7.3.2 post-checks are applied per item: an item with an unknown category, no quote (confirmed/unclear) or no reason (unclear/missing) is dropped; a missing item's quote is forced to null; an unknown decision key becomes `other`; statements are cut to 140 characters. Only a reply with no JSON object or no items array counts as invalid (one retry if ≥ 6 s remain, then rules-only).
- **Banner covers both cases:** "the AI step was off or unavailable".
- **Privacy page** names the free providers and warns that free tiers may keep submitted text; masking is recommended.
- **Not measured yet.** No key is configured, so the eval (2.7) runs rules-only; full-mode numbers come when a key is added.

### Task 2.7: test set and eval

- **All 22 requests are synthetic or spec samples.** No real client requests were collected for Round 2 (that needs consent; planned for Round 3). Gold labels were written by hand from each request, not from BriefReady's output.
- **Gold differs from §18 in two places.** §18 lists `deadline_date` as missing for vague-website ("quickly") and `tone_voice` as missing for content-posts ("trendy"). A decision that is mentioned vaguely is _unclear_, not missing, so the gold marks those as unclear.
- **Matching rules.** A gold unclear/confirmed entry is found when an item with that label overlaps the gold quote's position (decision key not required, since rules often use `other`). Missing recall matches by decision key. Extra metrics: confirmed recall, "false missing" (a decision marked missing although the gold says it is stated) and project-type accuracy.
- **Runs inside Vitest** (`eval/vitest.config.mts`) to reuse the `@/` alias without adding a TypeScript runner. Fixed reference date 2026-12-05 so relative dates are stable.
- **Invented-fact review (baseline):** the one candidate, "1 March 2027" in long-email-grocery, is in the request (the Figma hand-off date); it is just not in the gold. 0 invented facts after review.
- **Known gaps from the baseline:** confirmed recall is 30.9%, because rules alone cannot recognise features, responsibilities or file formats; this is what the optional model step is for. Hinglish ("jaldi") is not in the lexicon. "signs off" is not a sign-off hint.

### 2026-12-05: first checklist and lexicon tuning (eval, rules-only, 22 requests)

- `sign_off` hints: added "signs off", "signed off" ("our team signs off by email" was marked missing).
- Time lexicon: added "jaldi" (Hindi/Hinglish for "quickly"), the first mixed-language term.

| Metric                  | Before (fe0d98f) | After |
| ----------------------- | ---------------- | ----- |
| Unclear recall          | 84.4%            | 86.7% |
| False missing           | 7                | 5     |
| Missing-decision recall | 96.7%            | 96.7% |
| False confirmed         | 0%               | 0%    |
| Quote verification      | 100%             | 100%  |

### 2026-12-06: info screen and visual identity (user request)

- **Info screen, same page.** The spec keeps BriefReady to one page with an empty state. Testers didn't know what the site did, so the page now opens on a short info screen (what it does, a marked-up example, three steps) with "Try the bakery example" and "Paste your own request". It is a view on the same URL, not a landing route. Anyone with a saved draft goes straight to the workspace, and "How it works" brings the info screen back.
- **Look.** Default Tailwind styling looked like every other site. The new theme is an editor's desk. Labels are still text + icon (now drawn as stamps), contrast is AA (red pen #b3261e is 6.1:1 on the page colour), focus outlines are kept and motion stays reduced when the user asks.
- **Fonts.** Atkinson Hyperlegible Next for body text (designed for low-vision readers). Newsreader for headings, Courier Prime for stamps, Kalam (Indian Type Foundry) for handwritten notes. All are SIL OFL and self-hosted by `next/font`.

### 2026-12-06: Gemini on, 5 s timeout, call guards (user decisions)

- **Model:** `gemini-3.5-flash-lite` on Google's free tier (OpenAI-compatible endpoint). `gemini-2.5-flash` is closed to new keys; 3.5 Flash Lite answered in about 1–4 s.
- **Timeout 5 s, instant fallback** (was 20 s). Gemini usually answers in about 3 s; past 5 s the user gets the rules-only result. With 5 s there is no time for the spec's retry (it needs ≥ 6 s left), so retries only happen if `LLM_TIMEOUT_MS` is raised.
- **Hard rule 6 changed, with the user's OK:** the yellow rules-only banner is now a quiet note under Review ("Checked by rules. Some requirements may need confirming by hand."). It is still visible, just not an alert. The user picked this over a fully invisible fallback.
- **Guards** (per server instance): at most `LLM_MAX_PER_MIN` (10) model calls a minute; after 3 failures in a row, skip the model for 60 s; replies over 200,000 characters are rejected; `<request>` tags typed into a request are defused so they can't close the data block. The key is only read on the server (no `NEXT_PUBLIC_` prefix). It's stored as a Secret in Vercel and kept in a git-ignored `.env.local` on the dev machine.
- **E2E always runs rules-only** (empty model key in the Playwright config), so its assertions stay deterministic.
- **Eval (22 requests):**

| Run                    | Confirmed recall | Unclear recall | Missing recall | False confirmed | Invented (after review) | p95   |
| ---------------------- | ---------------- | -------------- | -------------- | --------------- | ----------------------- | ----- |
| Rules only (3dbcb1c)   | 30.9%            | 86.7%          | 96.7%          | 0%              | 0                       | 25 ms |
| Gemini, 20 s (bd75736) | 72.1%            | 97.8%          | 100%           | 2.2%            | 0 (3 reviewed)          | 5.3 s |
| Gemini, 5 s (c6c8640)  | 77.9%            | 88.9%          | 100%           | 4.4%            | 0 (1 reviewed)          | 5.0 s |

In the 5 s run, 6 of 22 calls got a 503 or timed out and fell back to rules. A first 5 s run was thrown away because the key was rotated in the middle of it (HTTP 401; the breaker paused the model as designed).

### 2026-12-12: hard rule 1 covers the client reply (user decision)

The Round 2 PDF committed to a client-reply step "under the same no-citation rule". Rule 1 now reads: a confirmed or unclear item needs a quote found in the request **or in the pasted client reply**. Reply quotes go through the same verifier against the reply text, and the item shows where its quote came from. Approved by the user on 12 Dec.

### 2026-12-12: Round 3, Improvement 1: prompt, lexicon and checklist tuning (Gemini, 22 requests × 3)

Eval now repeats each request (`EVAL_REPEAT=3`) and reports the mean and worst run, the fallback rate, and real vs synthetic requests separately. All runs below are `gemini-3.5-flash-lite` with a 5 s cap, measured on the working tree on top of e0c7353. Result files: `eval/results/2026-12-12-e0c7353-*`.

| Step                                        | Confirmed recall    | Unclear recall  | False confirmed   | Missing recall | False missing | Fallback     | p95   |
| ------------------------------------------- | ------------------- | --------------- | ----------------- | -------------- | ------------- | ------------ | ----- |
| Baseline (Round 2 prompt)                   | 86.3% (worst 82.4%) | 94.8%           | 4.4% (worst 6.7%) | 97.8%          | 7 (worst 9)   | 0%           | 3.0 s |
| 1. Prompt v2 + hint rule for model items    | 89.7% (88.2%)       | 93.3%           | 4.4% (4.4%)       | 96.0%          | 2.3 (3)       | 0%           | 3.0 s |
| 2. + deferral and vague-owner lexicon terms | 89.7%\*             | 100%\*          | 0% (0%)           | 97.8%\*        | 3\*           | 33% (outage) | 3.5 s |
| 3. + natural checklist hints (final)        | **93.1% (89.7%)**   | **100% (100%)** | **0% (0%)**       | 96.0% (95.6%)  | **0 (0)**     | 0%           | 3.2 s |

\*Step 2: Gemini failed on half the calls in passes 1–2 (a temporary free-tier limit; the backup model failed too, so it was account-wide). Figures are from the clean pass 3.

Invented-fact candidates in every run were checked by hand and are in the request ("doctors", "patients", "for a school annual day", "1 March 2027", "for our laundry service"): 0 invented.

What changed:

1. **Prompt v2:** one item per decision with a quote covering only that decision; a client's question or something deferred is unclear; pick the decision key by what the quote is about; never list as missing a decision another item already covers. The examples in the prompt deliberately use different wording from the test set.
2. **Gap check:** a model "missing" item is dropped when that decision's checklist hints appear in the request, the same test the checklist already used.
3. **Lexicon (134 → 145 terms):** hedge terms for things put off ("can come later", "can wait", "for now", "later on", "later stage", "phase 2", "decide later", "figure out"); vague-responsibility terms "someone" and "handle". Through hard rule 3, a confirmed item containing them becomes unclear, deterministically.
4. **Checklist hints:** colour/palette/font words for style; "logo"/"branding" for app design assets; "dark mode", "notification(s)", "search", "chat" for features; "a3"/"a4"/"a5" for design usage.

Rules-only, same changes: unclear recall 86.7% → 95.6%, false missing 5 → 1, everything else unchanged (missing recall 96.7%, confirmed recall 30.9%, false confirmed 0%).

**Caveat:** these fixes were chosen from failures on this synthetic set, so they may fit it too closely. The real-request set (Improvement 2) is the honest check, and the eval reports it separately.

### 2026-12-12: backup model (Improvement 1c)

`LLM_FALLBACK_MODEL` (deployed: `gemini-3.1-flash-lite`, about 2–3 s) is tried when the main model fails fast, within the same 5 s budget. It isn't tried if less than 1.5 s is left. In the healthy runs above it never triggered. During the step-2 outage both models failed, so a backup on a different provider (OpenRouter free model, via `LLM_FALLBACK_BASE_URL` / `LLM_FALLBACK_API_KEY`) is the next step if fallbacks matter in judging. Unit-tested with mocked failures.

### 2026-12-12: client-reply step (Round 3, improvement 3)

- **Where it lives:** a "Client replied?" box at the end of the Questions tab, because the reply answers those questions. A second API route (`/api/reply`) keeps the analysis route unchanged; both are stateless and log no text.
- **Three matchers, most reliable first:** numbered answer lines map to the questions in the order they were copied (the email and chat exports number them); then the model; then the rules engine on the reply, by decision key. The catch-all `other` key never matches, because it paired a "maybe" in one answer with an unrelated vague point in testing.
- **Same rules as the analysis:** every answer quotes the reply exactly (rule 1, extended on 12 Dec), and vague answers stay Unclear (rule 3), e.g. "Not sure yet, maybe later" for hosting. Masking applies to the reply too.
- **No new storage:** the reply lives in the browser draft only (`replyText`, optional in the draft schema so older drafts still load).
- **Bug found on the way:** `/api/analyze` created the model caller inside each request, so the per-minute cap and the 3-failure pause never took effect in production. Both routes now share one caller per server instance.

### 2026-12-13: Indian amounts, Hinglish and festivals (Round 3, improvement 2)

- **Money:** currency can come after the number ("15000 rupees", "25,000/-", "रुपये"). Indian units (lakh, lac, L, crore, cr, hazaar, हजार, लाख, करोड़) now count as rupees, so "2 lakh" is **confirmed** (before: "currency not stated"); "k" and "thousand" still say currency not stated. A range ("2-3 lakh", "₹40 to 60k") is unclear: "A range, not a fixed amount." Bare numbers, ISO dates and "5 litres" are not money (tested).
- **Lexicon 145 → 190 terms:** Hinglish time words ("kal tak", "jaldi se jaldi", "agle hafte", "turant"…), style ("achha sa", "badhiya", "best quality"…), quantity ("thoda", "kuch"…), budget ("sasta", "budget mein"…), hedges ("shayad", "ho sake to", "baad mein"…), responsibility ("aap dekh lo", "aap sambhal lo"…); plus "might" and "may need" from the first reviewed suggestion round (below).
- **Festivals:** 20 more Indian festivals and seasons (Ganesh Chaturthi, Dussehra, Raksha Bandhan, Makar Sankranti, Lohri, Baisakhi, Bihu, Gudi Padwa, Ugadi, Akshaya Tritiya, Independence/Republic Day, wedding/shaadi season…), and Hinglish forms: "Diwali se pehle", "Holi tak", "ke baad".
- **Test set 22 → 28:** 6 new synthetic requests with hand labels: 4 Hinglish, 1 with "1.5L" and an approver, 1 mixing Devanagari ("बजट 20 हजार"). Still no real requests (they need consent); the eval reports real vs synthetic separately once they arrive.

| Run (28 requests)          | Confirmed recall      | Unclear recall | False confirmed | Missing recall      | False missing | Fallback      | p95               |
| -------------------------- | --------------------- | -------------- | --------------- | ------------------- | ------------- | ------------- | ----------------- |
| Rules only, before "might" | 36.4%                 | 96.5%          | 0%              | 97.3%               | 2             | —             | 26 ms             |
| Rules only, after "might"  | 36.4%                 | 98.2%          | 0%              | 97.3%               | 2             | —             | 26 ms             |
| Gemini ×3 (pass 1 / 2 / 3) | 90.9% / 87.5% / 79.5% | 100% each      | 0% each         | 97.3 / 95.5 / 96.4% | 1 / 3 / 2     | 0 / 0 / 21.4% | 3.0 / 3.2 / 5.0 s |

On the 7 Hinglish/Indian requests, the rules alone caught every unclear point and every amount (including the Devanagari one); the confirmed features written in Hindi ("order kar sake", "UPI se pay kar sake") need the model, which found them. Known misses: "Instagram" in one Hinglish request is not always confirmed, and "aap sambhal lo" leaves _content owner_ flagged missing. In pass 3 Gemini failed on 6 of 28 calls; the backup model rescued one (`llm_backup`, 2.2 s), the first time it fired in a real run. Invented-fact candidates (7) were all checked: each is in its request.

### 2026-12-13: how the word list learns (user decision)

The user asked for the dictionary to learn new words by itself. Learning from live requests would store users' text on the server (hard rule 4) and needs a database (out of scope), and a prompt injection could teach it bad words. **Chosen with the user: a reviewed loop.** `npm run lexicon:suggest` reads the eval results (test-set requests only), lists every point the model marked Unclear that the rules missed, and ranks candidate words and phrases (`eval/lexicon-suggestions.md`). A person adds only terms that are vague in most contexts, reruns the eval and logs the numbers here.

First round (13 Dec): 14 uncovered quotes, 65 candidates. Added "might" and "may need" (hedges). Rejected: "later" alone ("3 days later" is precise), topic words ("clinic", "app", "logo"), dates and frequencies the model was over-cautious about, and "can you write the text?" (a question, already handled by the prompt).

### 2026-12-13: simulated clients and walkthroughs instead of real ones (user decision)

Collecting 40 real, consented requests and running 5 real user tests was not possible in the 72-hour window. With the user's agreement they were replaced by **clearly labelled simulations**: 20 simulated client requests (`source: "simulated-client"`), 14 more synthetic edge cases, 10 **held-out** simulated requests (`simulated-holdout`, written after tuning and never tuned on), and 5 simulated persona walkthroughs. Nothing simulated is presented as real; the Round 3 PDF says so.

**Rules-only, 62 requests, before → after tuning on the simulated set:** unclear recall 78.6% → 98.0%, missing recall 88.4% → 93.8%, false confirmed 3.1% → 1.0%, false missing 15 → 4, project type 82.3% → 98.4%. Changes:

- **Project-type classifier:** strong keywords (website, online store, app, logo, magazine, catalogue, menu card, invitation, scripts…) count double; loose ones (content, posts, page, Instagram) single. Ties are still "other" (spec).
- **Money:** ranges with two currency signs ("₹60,000 to ₹70,000"); a limit after the number ("4 lakh tak", "40k max", "or so") is approximate.
- **Dates:** a month and year without a day ("April 2027") is unclear, "Day not stated".
- **References:** "like https://…" and "like www…" count as reference products.
- **Festivals:** Valentine's Day, Mother's Day, Black Friday.
- **Lexicon:** style words (earthy, warm, royal, classy, trustworthy, friendly), open budgets (not fixed, tell us your price), deferrals (discuss later); "around/about/~" moved from budget to quantity (walkthrough 4); "should be able to" removed from hedges (walkthrough 1).
- **Checklist hints:** features (donation, complaint, upload, lectures, enquiry…), source material (notes, transcripts, demo, photos), usage (t-shirts, banners, merch), existing assets (keep our, our colour), sign-off (final okay).

**Held-out check (10 requests, rules only):** unclear recall 58.8%, false confirmed 11.8%, false missing 10, against 100% / 0% / 1 on the simulated set it was tuned on. The word list fits what it has seen and generalises poorly, which is why the model step and the reviewed `lexicon:suggest` loop exist. The held-out set stays untuned so it remains an honest check.

### 2026-12-13: question templates for every decision (walkthrough 1)

20 of 37 decisions had no question template, so the generic fallback produced sentences like "Could you confirm the will the client edit content later (cms)??". All 20 now have friendly and formal questions written for a client to read, and a unit test fails if any decision lacks one. The style question now asks for "examples (websites, designs or posts)" so it also fits writing work.

### 2026-12-13: final eval (72 requests) and WhatsApp timestamps

Gemini ×3: confirmed recall 92.3%, unclear 96.5%, missing 94.3%, false confirmed 3.5%, false missing 7.7 per 72 requests, fallback 2.3%, p95 3.8 s, 0 invented quotes. Held-out 10 (never tuned on): confirmed 94.9%, unclear 86.3% with Gemini vs 58.8% rules-only. Result files: `eval/results/2026-12-13-db122f3-*-final-72.json`.

Reviewing the invented-fact candidates found WhatsApp export timestamps ("[10:42 am, 3/12/2026] Ritu: …") read as a confirmed deadline. Fixed in `dateHits`: a date inside "[…]" at the start of a line is skipped (unit test). Rules-only rerun: candidates 15 → 9, other metrics unchanged. The Gemini numbers above predate this fix.

Count ranges ("10-12 pages") are the main cause of false confirmed. They are not fixed now: half the cases are in the held-out set, and fixing them would make that set no longer untouched. Next step in the roadmap.
