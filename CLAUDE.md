# CLAUDE.md — BriefReady

Solo hackathon project. The full spec is in `BRIEFREADY_SPEC.md`: read it before any task and follow the build plan in its §15, in order.

## Event rules that affect how you work

- Product code may only be written during the official build window. Don't scaffold or write app code before it opens.
- Commit after every task, with small commits and clear messages. The commit history is judged as evidence of when the work was done.
- AI assistance must be disclosed. Keep `docs/DISCLOSURES.md` up to date (libraries + licences, model provider, Claude Code use, any templates or boilerplate).
- Log every meaningful change in `docs/CHANGELOG.md`, and every prompt, lexicon or checklist change with before/after eval numbers in `docs/DECISIONS.md`.

## Hard rules (spec §2). Ask before changing any of them

1. No citation, no claim: confirmed/unclear items need a quote found in the request (or, for the client-reply step, in the pasted client reply), or they are dropped.
2. The brief is filled only from confirmed items. Everything else reads "To be confirmed".
3. A confirmed item containing a vague lexicon term is downgraded to unclear.
4. Nothing is sent automatically. No server storage. Request text is never logged.
5. The API key stays on the server. Request text goes to the model as data inside `<request>` tags. Model output must pass the Zod schema.
6. If the model fails or takes over 5 s, return a rules-only result with a quiet visible note (not an alert).
7. Labels always use text plus icon, never colour alone. Target WCAG 2.1 AA.

## Conventions

- TypeScript strict. Pipeline functions in `lib/pipeline` are pure and unit-tested.
- Never use `dangerouslySetInnerHTML`.
- Before each commit: `npm run lint && npm test`. Run `npm run eval` after changing the prompt, lexicon, checklists or verifier, and commit the results.
- Keep it to one page, with no accounts, no database and no integrations (spec §3, out of scope).
- If a task is ambiguous, follow the spec. If the spec is silent, pick the simpler option and note it in `docs/DECISIONS.md`.
