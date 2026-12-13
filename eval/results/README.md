# Eval results

Each file is one `npm run eval` run: `<date>-<commit>-<rules|full>[-x<repeats>][-<label>].json`. `full` means Gemini was on; `x3` means each request ran 3 times. Runs from 12–13 Dec were measured on uncommitted work on top of the named commit, so the label says which step they belong to. Every step is explained, with its numbers, in `docs/DECISIONS.md`.

| File | What it measured |
| --- | --- |
| `2026-12-05-f4c6318-rules.json` | Round 2 baseline, rules only, 22 requests |
| `2026-12-05-3dbcb1c-rules.json` | Round 2 after the first word-list tuning |
| `2026-12-06-bd75736-full.json` | First Gemini run, 20 s timeout |
| `2026-12-06-c6c8640-full.json` | Gemini with the 5 s timeout |
| `2026-12-12-e0c7353-full-x3-baseline.json` | Round 3 start: Gemini ×3, Round 2 prompt |
| `2026-12-12-e0c7353-full-x3-prompt-v2.json` | After prompt v2 and the hint rule |
| `2026-12-12-e0c7353-full-x3-lexicon-v2.json` | After deferral/owner terms (passes 1–2 hit a Gemini outage) |
| `2026-12-12-e0c7353-full-x3-final.json` | End of Improvement 1 tuning (22 requests) |
| `2026-12-12-e0c7353-rules-final.json` | Same, rules only |
| `2026-12-13-db122f3-rules-hinglish.json` | 28 requests with Hinglish/Indian cases, rules only |
| `2026-12-13-db122f3-full-x3-hinglish.json` | Same, Gemini ×3 |
| `2026-12-13-db122f3-rules-suggest-round1.json` | After the first reviewed `lexicon:suggest` round |
| `2026-12-13-db122f3-rules-62-before.json` | 62 requests before the simulated-client fixes |
| `2026-12-13-db122f3-rules-62-after.json` | 62 requests after them |
| **`2026-12-13-db122f3-rules-final-72.json`** | **Final: 72 requests, rules only** |
| **`2026-12-13-db122f3-full-x3-final-72.json`** | **Final: 72 requests, Gemini ×3** |
