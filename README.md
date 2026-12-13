# BriefReady

Paste a client's project request (from chat or email) and get a draft you can check before you quote:

- the **original request**, with the phrases the review relies on underlined;
- a **review** where every point is **Confirmed**, **Unclear** or **Missing** (text + icon, never colour alone), and every confirmed or unclear point quotes the request;
- an **editable brief and deliverables checklist** filled **only** from confirmed points, with everything else marked _To be confirmed_;
- **up to 7 prioritised questions** for the client, copyable as an email or a chat message;
- a **client-reply step**: paste the client's answers and the points they settle move to Confirmed, each quoting the reply, so the brief fills in.

**Core rule: no citation, no claim.** BriefReady never presents a guess as a fact.

Built solo for CodeAstra India 2026 (Round 2, 5–8 Dec 2026). Full build spec: [`BRIEFREADY_SPEC.md`](BRIEFREADY_SPEC.md).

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

| Script              | What it does                                                               |
| ------------------- | -------------------------------------------------------------------------- |
| `npm run dev`       | Dev server                                                                 |
| `npm run build`     | Production build                                                           |
| `npm run lint`      | ESLint                                                                     |
| `npm test`          | Unit tests (Vitest, 109 tests)                                             |
| `npm run e2e`       | End-to-end tests (Playwright; first run `npx playwright install chromium`) |
| `npm run eval`      | Runs the 22-request test set and writes `eval/results/*.json`              |
| `npm run typecheck` | TypeScript, strict                                                         |

## Evaluation (22 requests)

| Metric                  | Rules only (5 Dec) | With Gemini, 5 s cap (6 Dec) | Round 2 target      |
| ----------------------- | ------------------ | ---------------------------- | ------------------- |
| Quote verification rate | 100%               | 100%                         | 100%                |
| Invented facts          | 0 (1 reviewed)     | 0 (1 reviewed)               | ≤ 1 per 10 requests |
| Missing-decision recall | 96.7%              | 100%                         | ≥ 70%               |
| Unclear recall          | 86.7%              | 88.9%                        | ≥ 75%               |
| False "confirmed"       | 0%                 | 4.4%                         | ≤ 10%               |
| Confirmed recall        | 30.9%              | **77.9%**                    | —                   |
| Latency p95             | 25 ms              | 5.0 s (cap; then rules)      | < 20 s              |

With Gemini on, 6 of the 22 calls hit a free-tier 503 or the 5 s cap and fell back to rules, so the full-mode numbers include those fallbacks.

The test set is the 6 spec samples plus 16 synthetic edge cases (Hinglish, emoji, bullets, prompt injection, long email…). Details and history: [`docs/TESTING.md`](docs/TESTING.md).

## Known limitations

- **Rules alone miss most confirmed requirements** (confirmed recall 30.9%). The Gemini step lifts it to 77.9%, but when Gemini is slow or down the result falls back to rules. The brief stays honest either way (fields read _To be confirmed_).
- **English first.** Only one Hinglish word ("jaldi") is in the lexicon so far.
- **Test set is synthetic.** No real client requests yet (needs consent). Planned for Round 3.
- **Rate limit is per server instance** (in memory), so it is approximate on serverless hosting.
- **Free model tier** (Gemini) may keep submitted text and sometimes returns 503 or takes over 5 s; the privacy page says so, masking is available, and slow calls fall back to rules.
- Not a contract or legal advice. Everything is a draft to check.

## Privacy

Nothing is stored on the server and request text is never logged. Drafts live only in your browser (Clear removes them). See [`docs/PRIVACY.md`](docs/PRIVACY.md) and the in-app privacy page.

## Disclosures

Built with help from Claude Code (Anthropic). Libraries, licences and AI use: [`docs/DISCLOSURES.md`](docs/DISCLOSURES.md). Decisions and changes: [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/CHANGELOG.md`](docs/CHANGELOG.md).

## Licence

No licence chosen yet: all rights reserved by the author.
