# Disclosures

## Templates and boilerplate

- Project scaffolded with `create-next-app` (Next.js 16.5.0) on 2026-12-05, inside the build window. The template home page and images were replaced or removed; `app/layout.tsx`, `app/globals.css`, `next.config.ts`, `eslint.config.mjs`, `tsconfig.json` and `AGENTS.md` come from the template.

## AI assistance

- **Claude Code** (Anthropic, model Claude Opus 5.5) is used as a coding assistant throughout the build: scaffolding, writing code and tests, and docs. Commits it helped write carry a `Co-Authored-By: Claude` trailer. All work is reviewed and directed by the participant.
- **No AI model in the product.** The app uses no paid or hosted AI API: every review item comes from BriefReady's own rules (lexicon, regexes, chrono-node dates, per-type checklists). The pipeline keeps a `propose` hook so a model could be added later; any model output would still have to pass the quote verifier.

## Libraries

| Library                                                      | Licence     | Use                                 |
| ------------------------------------------------------------ | ----------- | ----------------------------------- |
| next                                                         | MIT         | Framework                           |
| react, react-dom                                             | MIT         | UI                                  |
| tailwindcss, @tailwindcss/turbopack                          | MIT         | Styling                             |
| typescript                                                   | Apache-2.0  | Language                            |
| eslint, eslint-config-next, eslint-config-prettier           | MIT         | Linting                             |
| prettier                                                     | MIT         | Formatting                          |
| vitest                                                       | MIT         | Unit tests                          |
| @playwright/test                                             | Apache-2.0  | End-to-end tests                    |
| chrono-node                                                  | MIT         | Date parsing in the rules engine    |
| zod                                                          | MIT         | Request and model-output validation |
| lucide-react                                                 | ISC         | Icons                               |
| @radix-ui/react-tabs, -dropdown-menu, -dialog, -alert-dialog | MIT         | Accessible UI primitives            |
| Geist font (via `next/font`)                                 | SIL OFL 1.1 | Typeface                            |
