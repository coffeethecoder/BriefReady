# BriefReady

Paste a client's project request and get a draft brief: confirmed requirements (each quoting the request), unclear wording, missing decisions, a deliverables checklist and prioritised questions for the client. Nothing is presented as fact without a quote from the request.

Built solo for CodeAstra India 2026, Round 2. Full spec: [`BRIEFREADY_SPEC.md`](BRIEFREADY_SPEC.md).

> Work in progress. Live link, architecture and eval results will be added as the build progresses.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: add a free Gemini/OpenRouter key
npm run dev                  # http://localhost:3000
```

## Scripts

| Script              | What it does                                                               |
| ------------------- | -------------------------------------------------------------------------- |
| `npm run dev`       | Dev server                                                                 |
| `npm run lint`      | ESLint                                                                     |
| `npm test`          | Unit tests (Vitest)                                                        |
| `npm run e2e`       | End-to-end tests (Playwright; first run `npx playwright install chromium`) |
| `npm run typecheck` | TypeScript, strict                                                         |

## Disclosures

See [`docs/DISCLOSURES.md`](docs/DISCLOSURES.md) for libraries, AI model provider and AI coding assistance.
