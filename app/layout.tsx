import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Courier_Prime, Kalam, Newsreader } from "next/font/google";
import "./globals.css";

// Body: designed by the Braille Institute for low-vision readers.
const body = Atkinson_Hyperlegible_Next({ variable: "--font-body", subsets: ["latin"] });
// Headings: a newspaper serif.
const display = Newsreader({
  variable: "--font-display-face",
  subsets: ["latin"],
  style: ["normal", "italic"],
});
// Stamps and labels: typewriter.
const mono = Courier_Prime({ variable: "--font-type", subsets: ["latin"], weight: ["400", "700"] });
// Red-pen notes: Indian handwriting face (Indian Type Foundry).
const hand = Kalam({ variable: "--font-hand-face", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "BriefReady",
  description: "Turn a vague client request into a draft brief and client questions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${body.variable} ${display.variable} ${mono.variable} ${hand.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
