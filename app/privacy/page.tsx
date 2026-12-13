import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy & AI use · BriefReady" };

export default function Privacy() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10 text-base leading-relaxed">
      <h1 className="text-2xl font-bold">Privacy &amp; AI use</h1>
      <h2 className="text-lg font-semibold">What happens to the text you paste</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          The request, and any client reply you paste, is sent to our server only to create the
          review. It is not stored there and is never written to logs. Logs record only timing,
          status and item counts.
        </li>
        <li>
          The review is made by BriefReady&apos;s own rules (word lists, date and amount patterns,
          and checklists per project type), together with an AI step: the text is also sent, as data
          to analyse, to Google Gemini (free tier). If Gemini is slow or unavailable, the review is
          made by the rules alone. Free tiers of these services may keep submitted text and use it
          to improve their products, so use <strong>Mask contact details</strong> for anything
          personal. Every confirmed or unclear point must quote your request (or the client&apos;s
          reply) exactly, or it is discarded.
        </li>
        <li>
          Turn on <strong>Mask contact details</strong> to replace emails and phone numbers with
          [email] and [phone] in the request and in the client&apos;s reply before anything is
          analysed.
        </li>
      </ul>
      <h2 className="text-lg font-semibold">What stays in your browser</h2>
      <p>
        Your current draft (request, review, edits) is saved in this browser&apos;s local storage so
        it survives a reload. Use <strong>Clear</strong> to remove it. Nothing is sent to your
        client or anyone else for you: you copy the brief and questions yourself.
      </p>
      <h2 className="text-lg font-semibold">Limits</h2>
      <p>
        BriefReady produces a draft. Check every item before sending it. It is not a contract and
        not legal advice.
      </p>
      <p>
        <Link className="underline" href="/">
          ← Back to BriefReady
        </Link>
      </p>
    </main>
  );
}
