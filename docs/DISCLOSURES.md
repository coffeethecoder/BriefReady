# Disclosures

## Templates and boilerplate

- Project scaffolded with `create-next-app` (Next.js 16.5.0) on 2026-12-05, inside the build window. The template home page and images were replaced or removed; `app/layout.tsx`, `app/globals.css`, `next.config.ts`, `eslint.config.mjs`, `tsconfig.json` and `AGENTS.md` come from the template.

## AI assistance

- **Claude Code** (Anthropic, model Claude Opus 5.5) is used as a coding assistant throughout the build: scaffolding, writing code and tests, and docs. All work is reviewed and directed by the participant.
- **Product model (optional, free only).** By default every review item comes from BriefReady's own rules (lexicon, regexes, chrono-node dates, per-type checklists). If `LLM_API_KEY` and `LLM_MODEL` are set, the server also sends the request text to a free model on an OpenAI-compatible API (Google Gemini's free tier or a free OpenRouter model) through plain `fetch`, with no SDK. No paid API is used. Every model item must quote the request exactly (quote verifier) or it is dropped; if the model fails or takes over 5 s, the rules-only result is shown with a quiet note. The deployed model is `gemini-3.5-flash-lite` on Google's free tier.

- **Test set:** the 16 synthetic requests and all gold labels in `testset/requests/` were drafted with Claude Code and reviewed by the participant. The 6 samples come from the spec. No real client data.

## Libraries

| Library                                                                        | Licence     | Use                                 |
| ------------------------------------------------------------------------------ | ----------- | ----------------------------------- |
| next                                                                           | MIT         | Framework                           |
| react, react-dom                                                               | MIT         | UI                                  |
| tailwindcss, @tailwindcss/turbopack                                            | MIT         | Styling                             |
| typescript                                                                     | Apache-2.0  | Language                            |
| eslint, eslint-config-next, eslint-config-prettier                             | MIT         | Linting                             |
| prettier                                                                       | MIT         | Formatting                          |
| vitest                                                                         | MIT         | Unit tests                          |
| @playwright/test                                                               | Apache-2.0  | End-to-end tests                    |
| chrono-node                                                                    | MIT         | Date parsing in the rules engine    |
| zod                                                                            | MIT         | Request and model-output validation |
| lucide-react                                                                   | ISC         | Icons                               |
| @radix-ui/react-tabs, -dropdown-menu, -dialog, -alert-dialog                   | MIT         | Accessible UI primitives            |
| Atkinson Hyperlegible Next, Newsreader, Courier Prime, Kalam (via `next/font`) | SIL OFL 1.1 | Typefaces                           |
