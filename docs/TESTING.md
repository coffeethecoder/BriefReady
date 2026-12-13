# Testing

## Strategy

| Layer      | Tool           | What it covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (109) | Vitest         | Data consistency; normaliser and index map (incl. emoji); every lexicon kind, money, counts, dates; project-type classifier; verifier (invented quote dropped, injection, downgrades, repeated quotes); gaps; **H2 property test** (300 random item sets: no unclear/missing text in any brief value); questions; export snapshot; API statuses and rate limit; logger never sees request text; model adapter (mocked: parsing, post-checks, retry, timeout, HTTP errors, backup model, rate cap, circuit breaker); saved-draft validation; client-reply matching, verification, masking and the full reply → brief round trip. |
| End to end | Playwright     | Against a production build: paste → analyse → labels → hover highlights; confirm with a note fills the brief; copy as email; rules-only note; draft restore and Clear; bad draft, Back button and too-long paste; client reply confirms a point and fills the brief. E2E always runs rules-only (empty model key) so results are deterministic.                                                                                                                                                                                                                                                                                 |
| Eval       | `npm run eval` | 22 requests with hand-written gold labels (`testset/requests/`), spec §13 metrics, results committed to `eval/results/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

Before each commit: `npm run lint && npm test`. After changing the lexicon, checklists, prompt or verifier: `npm run eval`, with before/after numbers in `DECISIONS.md`.

## Eval results

Rules-only rows have no model key; "Gemini on" rows use `gemini-3.5-flash-lite` (free tier). 22 requests: 6 spec samples + 16 synthetic edge cases.

| Date       | Commit   | Change                       | Quote verif. | Invented | Missing recall | Unclear recall | False confirmed | Confirmed recall | False missing | p95   |
| ---------- | -------- | ---------------------------- | ------------ | -------- | -------------- | -------------- | --------------- | ---------------- | ------------- | ----- |
| 2026-12-05 | fe0d98f  | Baseline                     | 100%         | 0        | 96.7%          | 84.4%          | 0%              | 30.9%            | 7             | 24 ms |
| 2026-12-05 | 3dbcb1c  | Sign-off hints, "jaldi"      | 100%         | 0        | 96.7%          | 86.7%          | 0%              | 30.9%            | 5             | 25 ms |
| 2026-12-06 | bd75736  | Gemini on, 20 s timeout      | 100%         | 0        | 100%           | 97.8%          | 2.2%            | 72.1%            | 5             | 5.3 s |
| 2026-12-06 | c6c8640  | Gemini on, 5 s timeout       | 100%         | 0        | 100%           | 88.9%          | 4.4%            | 77.9%            | 6             | 5.0 s |
| 2026-12-12 | e0c7353+ | Gemini ×3, R3 tuning (mean)  | 100%         | 0        | 96.0%          | 100%           | 0%              | 93.1%            | 0             | 3.2 s |
| 2026-12-12 | e0c7353+ | Rules only, R3 lexicon/hints | 100%         | 0        | 96.7%          | 95.6%          | 0%              | 30.9%            | 1             | 25 ms |

Round 2 targets: quote verification 100%, invented ≤ 1 per 10, missing recall ≥ 70%, unclear recall ≥ 75%, false confirmed ≤ 10%, p95 < 20 s. **All met, in both modes.** Invented-fact candidates with Gemini (3, then 1) were all reviewed and are in the request (e.g. "Website for a gym" from "ek website chahiye apne gym ke liye"; "doctors", "patients" listed in the clinic request).

Gemini runs vary: in the 5 s run, 6 of 22 calls hit a free-tier 503 or the cap and fell back to rules, which explains most of the drop in unclear recall. Confirmed recall still went up (77.9%).

### Main gaps (from the eval)

- **Confirmed recall 30.9%:** rules can't recognise features ("book a pickup"), responsibilities ("We will provide all text and photos") or file formats. The optional model step is meant for this.
- **False missing (5):** a decision is stated but its checklist hints don't match, e.g. "brown and cream" (style), "A4" (usage), "trendy captions" (tone).
- **Project type:** "site … booking system … content" scored a tie and fell back to _other_.

## User testing

Not done yet. Spec §13 plans 5 timed sessions (by hand vs with BriefReady) in Round 3; notes will go here, anonymised.
