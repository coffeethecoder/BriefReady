import type { ProjectType } from "@/lib/types";
import { normalise } from "./prepare";

type Scored = Exclude<ProjectType, "other">;

// Spec §7.2.6. Strong keywords name the deliverable and count double; loose ones only hint
// ("content", "posts" or "pages" turn up in every kind of request). Ties still give "other".
const KEYWORDS: Record<Scored, { strong: string[]; loose: string[] }> = {
  website: {
    strong: [
      "website",
      "web page",
      "webpage",
      "landing page",
      "online store",
      "e-commerce site",
      "ecommerce site",
      "portfolio site",
      "web app",
      "wordpress",
      "shopify",
      "wix",
    ],
    loose: ["site", "page", "domain", "hosting"],
  },
  mobile_app: {
    strong: ["app", "mobile application", "play store", "app store"],
    loose: ["android", "ios", "iphone"],
  },
  branding_design: {
    strong: [
      "logo",
      "branding",
      "visiting card",
      "business card",
      "menu card",
      "brochure",
      "poster",
      "flyer",
      "magazine",
      "catalogue",
      "catalog",
      "invitation",
      "packaging design",
    ],
    loose: ["brand", "identity", "packaging", "stickers", "banner", "templates"],
  },
  content_marketing: {
    strong: [
      "blog articles",
      "social media",
      "copywriting",
      "newsletter",
      "seo content",
      "scripts",
      "captions",
    ],
    loose: ["blog", "posts", "articles", "content", "instagram", "linkedin", "reels", "script"],
  },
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
    let score =
      kws.strong.reduce((s, kw) => s + 2 * count(t, kw), 0) +
      kws.loose.reduce((s, kw) => s + count(t, kw), 0);
    if (type === "mobile_app") score -= 2 * webApps; // "web app" is a website, not a mobile app
    return [type as Scored, score] as const;
  });
  scores.sort((a, b) => b[1] - a[1]);
  const [[best, top], [, second]] = scores;
  return top > 0 && top > second ? best : "other";
}
