import type { ProjectType } from "@/lib/types";
import { normalise } from "./prepare";

type Scored = Exclude<ProjectType, "other">;

// Spec §7.2.6.
const KEYWORDS: Record<Scored, string[]> = {
  website: [
    "website",
    "site",
    "landing page",
    "web page",
    "webpage",
    "wordpress",
    "shopify",
    "wix",
    "e-commerce site",
    "ecommerce site",
    "online store",
    "portfolio site",
    "web app",
  ],
  mobile_app: ["app", "android", "ios", "iphone", "play store", "app store", "mobile application"],
  branding_design: [
    "logo",
    "brand",
    "branding",
    "identity",
    "visiting card",
    "business card",
    "packaging",
    "poster",
    "brochure",
    "flyer",
  ],
  content_marketing: [
    "blog",
    "posts",
    "articles",
    "content",
    "copywriting",
    "captions",
    "social media",
    "instagram",
    "newsletter",
    "seo content",
    "reels",
  ],
};

/** Occurrences of `kw` (optionally plural) as whole words. */
function count(text: string, kw: string): number {
  const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.match(new RegExp(`(?<![\\p{L}\\p{N}])${esc}s?(?![\\p{L}\\p{N}])`, "gu"))?.length ?? 0;
}

export function classifyProjectType(text: string): ProjectType {
  const t = normalise(text).text;
  const webApps = count(t, "web app");
  const scores = Object.entries(KEYWORDS).map(([type, kws]) => {
    let score = kws.reduce((s, kw) => s + count(t, kw), 0);
    if (type === "mobile_app") score -= webApps; // "web app" is a website, not a mobile app
    return [type as Scored, score] as const;
  });
  scores.sort((a, b) => b[1] - a[1]);
  const [[best, top], [, second]] = scores;
  return top > 0 && top > second ? best : "other";
}
