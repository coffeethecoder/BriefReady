# Testing

## Strategy

| Layer      | Tool           | What it covers                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (90)  | Vitest         | Data consistency; normaliser and index map (incl. emoji); every lexicon kind, money, counts, dates; project-type classifier; verifier (invented quote dropped, injection, downgrades, repeated quotes); gaps; **H2 property test** (300 random item sets: no unclear/missing text in any brief value); questions; export snapshot; API statuses and rate limit; logger never sees request text; model adapter (mocked: parsing, post-checks, retry, timeout, HTTP errors). |
| End to end | Playwright     | Against a production build: paste → analyse → labels → hover highlights; confirm with a note fills the brief; copy as email; rules-only banner; draft restore and Clear.                                                                                                                                                                                                                                                                                                   |
| Eval       | `npm run eval` | 22 requests with hand-written gold labels (`testset/requests/`), spec §13 metrics, results committed to `eval/results/`.                                                                                                                                                                                                                                                                                                                                                   |

Before each commit: `npm run lint && npm test`. After changing the lexicon, checklists, prompt or verifier: `npm run eval`, with before/after numbers in `DECISIONS.md`.

## Eval results

Rules-only (no model key), 22 requests: 6 spec samples + 16 synthetic edge cases.

| Date       | Commit  | Change                  | Quote verif. | Invented | Missing recall | Unclear recall | False confirmed | Confirmed recall | False missing | p95   |
| ---------- | ------- | ----------------------- | ------------ | -------- | -------------- | -------------- | --------------- | ---------------- | ------------- | ----- |
| 2026-12-05 | 7971567 | Baseline                | 100%         | 0        | 96.7%          | 84.4%          | 0%              | 30.9%            | 7             | 24 ms |
| 2026-12-05 | a4c9897 | Sign-off hints, "jaldi" | 100%         | 0        | 96.7%          | 86.7%          | 0%              | 30.9%            | 5             | 25 ms |

Round 2 targets: quote verification 100%, invented ≤ 1 per 10, missing recall ≥ 70%, unclear recall ≥ 75%, false confirmed ≤ 10%, p95 < 20 s. **All met (rules-only).** Full-mode numbers will be added once a free model key is configured.

### Main gaps (from the eval)

- **Confirmed recall 30.9%:** rules can't recognise features ("book a pickup"), responsibilities ("We will provide all text and photos") or file formats. The optional model step is meant for this.
- **False missing (5):** a decision is stated but its checklist hints don't match, e.g. "brown and cream" (style), "A4" (usage), "trendy captions" (tone).
- **Project type:** "site … booking system … content" scored a tie and fell back to _other_.

## User testing

Not done yet. Spec §13 plans 5 timed sessions (by hand vs with BriefReady) in Round 3; notes will go here, anonymised.
