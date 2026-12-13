// `npm run eval` (spec §13). Runs analyze() on every testset/requests/*.json, prints a metrics
// table and writes eval/results/<date>-<gitsha>.json. Uses the free model if LLM_API_KEY and
// LLM_MODEL are set (in the env or .env.local), otherwise measures the rules-only pipeline.
// ponytail: runs inside Vitest only to reuse its "@/" alias; no extra TS runner dependency.
import { execSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "vitest";
import { modelFromEnv } from "@/lib/llm/client";
import { analyze } from "@/lib/pipeline";
import { normalise, toSpan } from "@/lib/pipeline/prepare";
import type { ProjectType, ReviewItem, Span } from "@/lib/types";

type GoldRef = { decisionKey: string; quoteContains: string };
interface Case {
  id: string;
  source: string;
  text: string;
  projectType: ProjectType;
  gold: { confirmed: GoldRef[]; unclear: GoldRef[]; missing: string[] };
}

const NOW = new Date("2026-12-05T10:00:00+05:30"); // fixed, so relative dates are stable
const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
const pct = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : 100);

/** Where a gold quote sits in the display text (same normalisation as verify). */
function locate(displayText: string, quote: string): Span | null {
  const n = normalise(displayText);
  const at = n.text.indexOf(normalise(quote).text);
  return at < 0 ? null : toSpan(n, at, at + normalise(quote).text.length);
}

type Tally = Record<
  | "quotes"
  | "quotesOk"
  | "unclear"
  | "unclearFound"
  | "falseConfirmed"
  | "confirmed"
  | "confirmedFound"
  | "missing"
  | "missingFound"
  | "falseMissing"
  | "typeOk"
  | "requests"
  | "fallbacks",
  number
> & { invented: { id: string; statement: string; quote: string | null }[]; latencies: number[] };

const tally = (): Tally => ({
  quotes: 0,
  quotesOk: 0,
  unclear: 0,
  unclearFound: 0,
  falseConfirmed: 0,
  confirmed: 0,
  confirmedFound: 0,
  missing: 0,
  missingFound: 0,
  falseMissing: 0,
  typeOk: 0,
  requests: 0,
  fallbacks: 0,
  invented: [],
  latencies: [],
});

function metricsOf(t: Tally) {
  const l = [...t.latencies].sort((a, b) => a - b);
  return {
    requests: t.requests,
    quoteVerificationRate: pct(t.quotesOk, t.quotes),
    inventedFactCandidates: t.invented.length,
    missingDecisionRecall: pct(t.missingFound, t.missing),
    unclearRecall: pct(t.unclearFound, t.unclear),
    falseConfirmed: pct(t.falseConfirmed, t.unclear),
    confirmedRecall: pct(t.confirmedFound, t.confirmed),
    falseMissing: t.falseMissing,
    projectTypeAccuracy: pct(t.typeOk, t.requests),
    fallbackRate: pct(t.fallbacks, t.requests),
    latencyP95Ms: l[Math.max(0, Math.ceil(0.95 * l.length) - 1)] ?? 0,
  };
}
type Metrics = ReturnType<typeof metricsOf>;
// For these, the worst run is the highest value; for the rest, the lowest.
const HIGHER_IS_WORSE = new Set([
  "inventedFactCandidates",
  "falseConfirmed",
  "falseMissing",
  "fallbackRate",
  "latencyP95Ms",
]);

test("eval", async () => {
  try {
    process.loadEnvFile(".env.local");
  } catch {} // optional
  const propose = modelFromEnv();
  const delayMs = propose ? Number(process.env.EVAL_DELAY_MS) || 3000 : 0; // free-tier limits
  // EVAL_REPEAT=3 runs every request 3 times to measure model variance (rules-only is deterministic).
  const repeat = propose ? Math.max(1, Number(process.env.EVAL_REPEAT) || 1) : 1;
  const files = readdirSync("testset/requests")
    .filter((f) => f.endsWith(".json"))
    .sort();
  const runs: Record<string, Metrics>[] = [];
  const cases: unknown[] = [];
  const invented: { run: number; id: string; statement: string; quote: string | null }[] = [];
  let first = true;

  for (let run = 0; run < repeat; run++) {
    // "all" plus one group per test-set source (real, synthetic, simulated-client…).
    const groups: Record<string, Tally> = { all: tally() };
    for (const file of files) {
      if (!first && delayMs) await new Promise((r) => setTimeout(r, delayMs));
      first = false;
      const c = JSON.parse(readFileSync(`testset/requests/${file}`, "utf8")) as Case;
      const started = Date.now();
      const out = await analyze(c.text, { propose, now: NOW });
      const ms = Date.now() - started;
      if (!out.ok) throw new Error(`${c.id}: ${out.error}`);
      const r = out.result;
      const items = r.items.filter((x) => !x.dismissed);
      const at = (g: GoldRef) => {
        const s = locate(r.displayText, g.quoteContains);
        if (!s) throw new Error(`${c.id}: gold quote not in text: ${g.quoteContains}`);
        return s;
      };
      const near = (s: Span) =>
        items.filter((x) => x.span && x.label !== "missing" && overlaps(x.span, s));
      const ts = [groups.all, (groups[c.source] ??= tally())];
      const add = (k: keyof Omit<Tally, "invented" | "latencies">, n = 1) =>
        ts.forEach((t) => (t[k] += n));

      add("requests");
      if (propose && r.mode === "rules_only") add("fallbacks");
      ts.forEach((t) => t.latencies.push(ms));

      // Quote verification: every confirmed/unclear item's quote is in the text.
      const normText = normalise(r.displayText).text;
      for (const x of items.filter((x) => x.label !== "missing")) {
        add("quotes");
        if (x.quote && normText.includes(normalise(x.quote).text)) add("quotesOk");
      }

      const misses: string[] = [];
      for (const g of c.gold.unclear) {
        const hit = near(at(g));
        add("unclear");
        if (hit.some((x) => x.label === "unclear")) add("unclearFound");
        else {
          misses.push(`unclear: ${g.quoteContains}`);
          if (hit.some((x) => x.label === "confirmed")) add("falseConfirmed");
        }
      }
      for (const g of c.gold.confirmed) {
        add("confirmed");
        if (near(at(g)).some((x) => x.label === "confirmed")) add("confirmedFound");
        else misses.push(`confirmed: ${g.quoteContains}`);
      }
      const missingKeys = new Set(
        items.filter((x) => x.label === "missing").map((x) => x.decisionKey),
      );
      for (const k of c.gold.missing) {
        add("missing");
        if (missingKeys.has(k)) add("missingFound");
        else misses.push(`missing: ${k}`);
      }
      const statedKeys = new Set(
        [...c.gold.confirmed, ...c.gold.unclear].map((g) => g.decisionKey),
      );
      const falseMissing = [...missingKeys].filter((k) => statedKeys.has(k));
      add("falseMissing", falseMissing.length);
      if (r.projectType === c.projectType) add("typeOk");

      // Invented-fact candidates: confirmed items matching no gold span (manual review).
      const goldSpans = [...c.gold.confirmed, ...c.gold.unclear].map(at);
      for (const x of items.filter(
        (x: ReviewItem) =>
          x.label === "confirmed" && !goldSpans.some((s) => x.span && overlaps(x.span, s)),
      ))
        ts.forEach((t) => t.invented.push({ id: c.id, statement: x.statement, quote: x.quote }));

      cases.push({
        run: run + 1,
        id: c.id,
        source: c.source,
        mode: r.mode,
        projectType: { expected: c.projectType, got: r.projectType },
        ms,
        misses,
        falseMissing,
        items: items.map(({ label, decisionKey, quote, source }) => ({
          label,
          decisionKey,
          quote,
          source,
        })),
      });
    }
    runs.push(Object.fromEntries(Object.entries(groups).map(([g, t]) => [g, metricsOf(t)])));
    invented.push(...groups.all.invented.map((x) => ({ run: run + 1, ...x })));
  }

  // Mean and worst run per metric, per group (all / real / synthetic).
  const summary = Object.fromEntries(
    Object.keys(runs[0]).map((g) => {
      const per = runs.map((r) => r[g]);
      const keys = Object.keys(per[0]) as (keyof Metrics)[];
      const mean = Object.fromEntries(
        keys.map((k) => [
          k,
          Math.round((10 * per.reduce((n, m) => n + m[k], 0)) / per.length) / 10,
        ]),
      );
      const worst = Object.fromEntries(
        keys.map((k) => {
          const v = per.map((m) => m[k]);
          return [k, HIGHER_IS_WORSE.has(k) ? Math.max(...v) : Math.min(...v)];
        }),
      );
      return [g, { mean, worst }];
    }),
  );
  const metrics = summary.all.mean as Metrics;

  const sha = execSync("git rev-parse --short HEAD").toString().trim();
  const date = new Date().toISOString().slice(0, 10);
  const mode = propose ? `full (${process.env.LLM_MODEL})` : "rules_only";
  mkdirSync("eval/results", { recursive: true });
  const path = `eval/results/${date}-${sha}${propose ? "-full" : "-rules"}${repeat > 1 ? `-x${repeat}` : ""}${process.env.EVAL_LABEL ? `-${process.env.EVAL_LABEL}` : ""}.json`;
  writeFileSync(
    path,
    JSON.stringify(
      { date, sha, mode, repeat, requests: files.length, metrics, summary, runs, invented, cases },
      null,
      2,
    ) + "\n",
  );

  const w = summary.all.worst as Metrics;
  const both = (k: keyof Metrics, unit = "%") =>
    repeat > 1 ? `${metrics[k]}${unit} (worst ${w[k]}${unit})` : `${metrics[k]}${unit}`;
  const rows: [string, string, string][] = [
    ["Quote verification rate", both("quoteVerificationRate"), "100%"],
    ["Invented-fact candidates (review)", both("inventedFactCandidates", ""), "0 after review"],
    ["Missing-decision recall", both("missingDecisionRecall"), "≥ 85%"],
    ["Unclear recall", both("unclearRecall"), "≥ 85%"],
    ["False confirmed", both("falseConfirmed"), "≤ 3%"],
    ["Confirmed recall", both("confirmedRecall"), "≥ 85% with model"],
    ["False missing", both("falseMissing", ""), "≤ 1 per 10 requests"],
    ["Project type accuracy", both("projectTypeAccuracy"), "—"],
    ["Fallback to rules", both("fallbackRate"), "≤ 10% with model"],
    ["Latency p95", both("latencyP95Ms", " ms"), "≤ 5 s"],
  ];
  const bySource = Object.entries(summary)
    .filter(([g]) => g !== "all")
    .map(([g, v]) => {
      const m = v.mean as Metrics;
      return `  ${g} (${m.requests}): confirmed ${m.confirmedRecall}%, unclear ${m.unclearRecall}%, missing ${m.missingDecisionRecall}%, false confirmed ${m.falseConfirmed}%, false missing ${m.falseMissing}`;
    })
    .join("\n");
  console.log(
    `\nBriefReady eval · ${mode} · ${files.length} requests × ${repeat} · ${sha}\n` +
      rows.map(([a, b, c]) => `${a.padEnd(34)} ${b.padEnd(24)} target ${c}`).join("\n") +
      `\n\nBy source:\n${bySource}` +
      `\n\nWritten to ${path}\n`,
  );
});
