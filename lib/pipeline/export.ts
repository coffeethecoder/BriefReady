import { PROJECT_TYPE_LABELS, type AnalysisResult, type Question } from "@/lib/types";
import { toBeConfirmed } from "./brief";

type BriefInput = Pick<AnalysisResult, "projectType" | "brief" | "checklist" | "items">;

const dateStr = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Spec §9 Markdown export. `plain` drops Markdown syntax for pasting into chat or email. */
export function briefToText(r: BriefInput, { plain = false, date = new Date() } = {}): string {
  const h1 = (s: string) => (plain ? s.toUpperCase() : `# ${s}`);
  const h2 = (s: string) => (plain ? `\n${s.toUpperCase()}` : `\n## ${s}`);
  const tbc = plain ? "TBC" : "**TBC**";
  const lines: string[] = [
    h1(`Project brief — ${PROJECT_TYPE_LABELS[r.projectType]}`),
    plain
      ? `Draft generated with BriefReady on ${dateStr(date)}. Items marked TBC need client confirmation.`
      : `_Draft generated with BriefReady on ${dateStr(date)}. Items marked TBC need client confirmation._`,
  ];

  for (const s of r.brief) {
    lines.push(h2(s.title));
    for (const f of s.fields) {
      const said = f.clientSaid ? ` (client said: "${f.clientSaid}")` : "";
      lines.push(`- ${f.label}: ${f.value ?? `${tbc}${said}`}`);
    }
  }

  if (r.checklist.length) {
    lines.push(h2("Deliverables checklist"));
    for (const c of r.checklist) {
      lines.push(c.confirmed ? `- [x] ${c.text}` : `- [ ] ${c.text} — TBC`);
    }
  }

  const open = toBeConfirmed(r.items);
  if (open.length) {
    lines.push(h2("To be confirmed"));
    for (const i of open)
      lines.push(
        `- ${i.statement}${i.quote && !i.statement.includes(i.quote) ? ` (client said: "${i.quote}")` : ""}`,
      );
  }
  return lines.join("\n") + "\n";
}

const numbered = (qs: Question[]) => qs.map((q, n) => `${n + 1}. ${q.text}`).join("\n");

/** Spec §7.7.6. Placeholders are left for the user to fill in. */
export function questionsToEmail(qs: Question[]): string {
  return `Hi [client name],\n\nThanks for sending the details. Before I share a quote, could you help with a few points?\n\n${numbered(qs)}\n\nThanks,\n[your name]\n`;
}

export function questionsToChat(qs: Question[]): string {
  return `Hi! Quick questions before I quote:\n${numbered(qs)}\n`;
}
