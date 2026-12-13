# BriefReady

Paste a client's project request (from chat or email) and get a draft you can check before you quote:

- the **original request**, with the phrases the review relies on underlined;
- a **review** where every point is **Confirmed**, **Unclear** or **Missing** (text + icon, never colour alone), and every confirmed or unclear point quotes the request;
- an **editable brief and deliverables checklist** filled **only** from confirmed points, with everything else marked _To be confirmed_;
- **up to 7 prioritised questions** for the client, copyable as an email or a chat message;
- a **client-reply step**: paste the client's answers and the points they settle move to Confirmed, each quoting the reply, so the brief fills in.

**Core rule: no citation, no claim.** BriefReady never presents a guess as a fact.

Built solo for CodeAstra India 2026 (Round 2: 5–8 Dec, Round 3: 11–14 Dec 2026). Full build spec: [`BRIEFREADY_SPEC.md`](BRIEFREADY_SPEC.md). Roadmap: [`docs/ROADMAP.md`](docs/ROADMAP.md).

**Live app:** https://brief-ready-five.vercel.app · **No sign-in, no accounts.** Try a sample from the "Try a sample" menu.

![BriefReady info screen](docs/screenshots/info.jpg)

![BriefReady workspace after analysing a sample](docs/screenshots/desk.jpg)

## How it works

```mermaid
flowchart LR
  A[Pasted request] --> B[prepare<br/>length check, optional masking,<br/>normalise with index map]
  B --> C[rules<br/>vague-word lexicon, money,<br/>counts, dates, festivals, 'like X']
  B --> D[optional free model<br/>Gemini / OpenRouter,<br/>request sent as data]
  C --> E[verify<br/>quote must be in the request,<br/>vague confirmed → unclear]
  D --> E
  E --> F[gaps<br/>checklist per project type]
  F --> G[brief<br/>confirmed items only]
  F --> H[questions<br/>≤ 7, blocking first]
```

- **Rules first, model optional.** By default everything runs on BriefReady's own rules (no AI API, no cost). If a free model key is set, the model proposes extra items in parallel; it never bypasses the verifier.
- **Verifier.** A confirmed or unclear item must quote the request exactly (after normalising quotes, dashes, case and spaces) or it is dropped. A "confirmed" quote that contains a vague word ("modern", "around", "ASAP") becomes unclear.
- **Edits stay local.** Relabelling, editing or dismissing an item reruns gaps → brief → questions in the browser, and every change is marked _edited by you_.

More: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Repository map

| Path                | What's there                                                                   |
| ------------------- | ------------------------------------------------------------------------------ |
| `app/`              | The page, the privacy page and the two API routes (`api/analyze`, `api/reply`) |
| `components/`       | The UI: request, review, brief and questions panels                            |
| `lib/pipeline/`     | The analysis pipeline: pure functions, unit-tested                             |
| `lib/llm/`          | The optional Gemini step: prompts, reply parsing, the guarded caller           |
| `lib/data/`         | Word list, decision checklists, question templates, samples                    |
| `state/`            | Browser state and saved-draft validation                                       |
| `tests/`            | Unit (Vitest) and end-to-end (Playwright) tests                                |
| `testset/`, `eval/` | 72 labelled requests, the eval runner, the word-list suggester, results        |
| `docs/`             | Architecture, testing, decisions, privacy, roadmap, disclosures, changelog     |
| `docs/submissions/` | Round 2 and Round 3 write-ups and PDFs, the Round 3 plan                       |

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: add a free Gemini/OpenRouter key
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable             | Default                        | Purpose                                                                                       |
| -------------------- | ------------------------------ | --------------------------------------------------------------------------------------------- |
| `LLM_API_KEY`        | _(empty)_                      | Optional. Free model key. Empty = rules-only.                                                 |
| `LLM_MODEL`          | _(empty)_                      | Model id, e.g. a `:free` model on OpenRouter or a Gemini model.                               |
| `LLM_BASE_URL`       | `https://openrouter.ai/api/v1` | Any OpenAI-compatible API. Gemini: `https://generativelanguage.googleapis.com/v1beta/openai`. |
| `LLM_FALLBACK_MODEL` | _(empty)_                      | Optional backup model, tried in the same time budget if the main one fails fast.              |
| `LLM_TIMEOUT_MS`     | `5000`                         | Past this, the rules-only result is returned (quiet note, no wait).                           |
| `LLM_MAX_PER_MIN`    | `10`                           | Model calls per minute per instance; extra requests use rules only (protects free quota).     |
| `MAX_INPUT_CHARS`    | `10000`                        | Request length limit.                                                                         |
| `RATE_LIMIT_PER_MIN` | `10`                           | Analyses per minute per IP (in memory).                                                       |

## Scripts

| Script                    | What it does                                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm run dev`             | Dev server                                                                                                      |
| `npm run build`           | Production build                                                                                                |
| `npm run lint`            | ESLint                                                                                                          |
| `npm test`                | Unit tests (Vitest, 118 tests)                                                                                  |
| `npm run e2e`             | End-to-end tests (Playwright; first run `npx playwright install chromium`)                                      |
| `npm run eval`            | Runs the test set (28 requests) and writes `eval/results/*.json`; `EVAL_REPEAT=3` repeats each request          |
| `npm run lexicon:suggest` | Lists vague phrases the model caught but the word list missed, for human review (`eval/lexicon-suggestions.md`) |
| `npm run typecheck`       | TypeScript, strict                                                                                              |

## Evaluation (72 requests, 13 Dec 2026)

`npm run eval` on 72 hand-labelled requests: 6 spec samples, 36 synthetic edge cases (Hinglish, lakh amounts, WhatsApp forwards, contradictions, prompt injection…), 20 simulated client requests and 10 held-out simulated requests that were never used for tuning. Gemini runs repeat each request 3 times.

| Metric                  | Rules only | With Gemini (mean of 3)     | Gemini, held-out 10 | Target     |
| ----------------------- | ---------- | --------------------------- | ------------------- | ---------- |
| Quote verification rate | 100%       | 100%                        | 100%                | 100%       |
| Invented facts          | 0          | 0 (all candidates reviewed) | 0                   | 0          |
| Confirmed recall        | 34.2%      | **92.3%**                   | 94.9%               | ≥ 85%      |
| Unclear recall          | 92.2%      | **96.5%**                   | 86.3%               | ≥ 85%      |
| Missing-decision recall | 94.6%      | **94.3%**                   | 95.2%               | ≥ 85%      |
| False "confirmed"       | 2.6%       | 3.5%                        | 13.7%               | ≤ 3%       |
| False missing           | 15         | 7.7 (≈ 1.1 per 10)          | 4.3                 | ≤ 1 per 10 |
| Fallback to rules       | —          | 2.3%                        | —                   | ≤ 10%      |
| Latency p95             | 1 ms       | 3.8 s                       | —                   | ≤ 5 s      |

What the numbers say: the model step does the heavy lifting and generalises to unseen wording; the rules alone don't (held-out unclear recall 58.8%). The misses are mostly **count ranges** ("10-12 pages", "150-200 words") marked confirmed. Details, per-source tables and history: [`docs/TESTING.md`](docs/TESTING.md).

## Known limitations

- **Rules alone miss most confirmed requirements** (about a third), and the word list generalises poorly to wording it hasn't seen (held-out set: unclear recall 58.8%). The Gemini step covers this; when Gemini is slow or down the result falls back to rules, and the brief stays honest (fields read _To be confirmed_).
- **No real data yet.** The 72 test requests are samples, synthetic edge cases and simulated client requests, and the Round 3 user tests were simulated walkthroughs (`docs/TESTING.md`). Real, consented requests and real user tests are the first roadmap item.
- **Hindi in Devanagari** is only partly covered (amounts like "₹20 हजार" work; vague words don't). Hinglish in Latin script is covered.
- **Contradictions** ("budget 50k… actually 40k") are not detected; both values are reported.
- A quote containing a listed vague word stays Unclear even when the point is clear in context (e.g. "approves everything"); one click relabels it.
- **Rate limit is per server instance** (in memory), so it is approximate on serverless hosting.
- **Free model tier** (Gemini) may keep submitted text and sometimes returns 503 or takes over 5 s; the privacy page says so, masking is available, and slow calls fall back to rules.
- Not a contract or legal advice. Everything is a draft to check.

## Privacy

Nothing is stored on the server and request text is never logged. Drafts live only in your browser (Clear removes them). See [`docs/PRIVACY.md`](docs/PRIVACY.md) and the in-app privacy page.

## Disclosures

Built with help from Claude Code (Anthropic). Libraries, licences and AI use: [`docs/DISCLOSURES.md`](docs/DISCLOSURES.md). Decisions and changes: [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/CHANGELOG.md`](docs/CHANGELOG.md).

## Licence

No licence chosen yet: all rights reserved by the author.
