import draftGuide from "./how-to-run-a-season-ticket-draft.md?raw";
import costsGuide from "./fair-way-to-split-season-ticket-costs.md?raw";
import templateGuide from "./free-season-ticket-draft-template.md?raw";
import tigersGuide from "./how-to-split-tigers-season-tickets.md?raw";
import unusedTicketsGuide from "./what-to-do-with-season-tickets-you-cant-use.md?raw";
import redWingsGuide from "./how-to-split-red-wings-season-tickets.md?raw";
import agreementGuide from "./season-ticket-sharing-agreement.md?raw";
import calculatorGuide from "./are-season-tickets-worth-it.md?raw";
import playoffsGuide from "./how-to-split-playoff-tickets.md?raw";
import companyGuide from "./how-to-manage-company-season-tickets.md?raw";
import policyGuide from "./company-season-ticket-policy-template.md?raw";

/** Paste the Google Sheets "make a copy" URL here when it is ready. */
export const GUIDE_TEMPLATE_SHEET_URL = "";
export const GUIDE_TEMPLATE_DOWNLOAD_PATH = "/downloads/rowbird-season-ticket-draft-template.xlsx";
export const GUIDE_TEMPLATE_SOURCE = "guide:free-season-ticket-draft-template";

export type GuideFaq = { q: string; a: string };
export type Guide = {
  slug: string;
  title: string;
  description: string;
  h1: string;
  summary: string;
  updated: string;
  answer: string;
  takeaways: string[];
  faq: GuideFaq[];
  audience?: "business";
  body: string;
};

/** Parse the deliberately small, consistent front-matter shape used by these supplied guides. */
export function parseGuide(markdown: string): Guide {
  const match = markdown.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match?.[1]) throw new Error("Guide front matter is missing");
  const fields = new Map<string, string>();
  const faq: GuideFaq[] = [];
  let currentFaq: Partial<GuideFaq> | null = null;
  const takeaways: string[] = [];
  let section = "";
  for (const line of match[1].split("\n")) {
    const scalar = line.match(/^([a-z0-9_]+):\s*(.*)$/);
    if (scalar?.[1] && scalar[2] !== undefined) {
      fields.set(scalar[1], scalar[2]);
      currentFaq = null;
      section = scalar[1];
      continue;
    }
    if (section === "takeaways") {
      const item = line.match(/^\s+- (.*)$/);
      if (item?.[1]) takeaways.push(item[1]);
    }
    const question = line.match(/^\s+- q:\s*(.*)$/);
    if (question?.[1] !== undefined) {
      currentFaq = { q: question[1] };
      faq.push(currentFaq as GuideFaq);
      continue;
    }
    const answer = line.match(/^\s+a:\s*(.*)$/);
    if (answer?.[1] !== undefined && currentFaq) currentFaq.a = answer[1];
  }
  const required = ["slug", "title", "description", "h1", "summary", "updated"] as const;
  for (const key of required) if (!fields.get(key)) throw new Error(`Guide ${key} is missing`);
  if (faq.some((item) => !item.q || !item.a)) throw new Error("Guide FAQ is incomplete");
  const field = (key: string) => {
    const value = fields.get(key);
    if (!value) throw new Error(`Guide ${key} is missing`);
    return value;
  };
  return {
    slug: field("slug"),
    title: field("title"),
    description: field("description"),
    h1: field("h1"),
    summary: field("summary"),
    updated: field("updated"),
    answer: field("answer"),
    takeaways,
    faq,
    ...(fields.get("audience") === "business" ? { audience: "business" as const } : {}),
    body: markdown.slice(match[0].length),
  };
}

export const guides: Guide[] = [
  parseGuide(draftGuide),
  parseGuide(costsGuide),
  parseGuide(templateGuide),
  parseGuide(tigersGuide),
  parseGuide(unusedTicketsGuide),
  parseGuide(redWingsGuide),
  parseGuide(agreementGuide),
  parseGuide(calculatorGuide),
  parseGuide(playoffsGuide),
  parseGuide(companyGuide),
  parseGuide(policyGuide),
];

export function getGuide(slug: string): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}

/** Editorial notes stay in the markdown source but never reach visitors or search engines. */
export function stripCheckMarkers(value: string): string {
  return value.replace(/\s*\[check[^\]]*\]/gi, "");
}

const TOPIC_LINKS: Record<string, { phrase: string; slug: string }[]> = {
  "how-to-run-a-season-ticket-draft": [
    { phrase: "one shared list", slug: "free-season-ticket-draft-template" },
    { phrase: "season cost", slug: "fair-way-to-split-season-ticket-costs" },
    { phrase: "No plan for unused games", slug: "what-to-do-with-season-tickets-you-cant-use" },
  ],
  "fair-way-to-split-season-ticket-costs": [
    { phrase: "in the draft", slug: "how-to-run-a-season-ticket-draft" },
    { phrase: "Games passed to friends", slug: "what-to-do-with-season-tickets-you-cant-use" },
    { phrase: "write it down", slug: "season-ticket-sharing-agreement" },
    { phrase: "the season-ticket price", slug: "are-season-tickets-worth-it" },
  ],
  "free-season-ticket-draft-template": [
    { phrase: "snake order", slug: "how-to-run-a-season-ticket-draft" },
    { phrase: "each person's share", slug: "fair-way-to-split-season-ticket-costs" },
    { phrase: "package total", slug: "are-season-tickets-worth-it" },
  ],
  "how-to-split-tigers-season-tickets": [
    { phrase: "run a snake draft", slug: "how-to-run-a-season-ticket-draft" },
    { phrase: "split it by shares", slug: "fair-way-to-split-season-ticket-costs" },
    { phrase: "games you can't use", slug: "what-to-do-with-season-tickets-you-cant-use" },
  ],
  "what-to-do-with-season-tickets-you-cant-use": [
    { phrase: "If you share your tickets", slug: "how-to-run-a-season-ticket-draft" },
    { phrase: "face value", slug: "fair-way-to-split-season-ticket-costs" },
  ],
  "how-to-split-red-wings-season-tickets": [
    { phrase: "hold a playoff draft", slug: "how-to-split-playoff-tickets" },
    { phrase: "one-page agreement", slug: "season-ticket-sharing-agreement" },
    { phrase: "split it by shares", slug: "fair-way-to-split-season-ticket-costs" },
  ],
  "season-ticket-sharing-agreement": [
    { phrase: "each person's share", slug: "fair-way-to-split-season-ticket-costs" },
    { phrase: "snake draft", slug: "how-to-run-a-season-ticket-draft" },
    { phrase: "Playoff tickets", slug: "how-to-split-playoff-tickets" },
  ],
  "are-season-tickets-worth-it": [
    { phrase: "split the package", slug: "fair-way-to-split-season-ticket-costs" },
  ],
  "how-to-split-playoff-tickets": [
    { phrase: "regular-season draft", slug: "how-to-run-a-season-ticket-draft" },
  ],
};

/** Add relevant internal links without changing any visible supplied copy. */
export function linkGuideTopics(guide: Guide, markdown: string): string {
  let linked = markdown;
  for (const { phrase, slug } of TOPIC_LINKS[guide.slug] ?? []) {
    const index = linked.indexOf(phrase);
    if (index >= 0) {
      linked = `${linked.slice(0, index)}[${phrase}](/guides/${slug})${linked.slice(index + phrase.length)}`;
    }
  }
  return linked;
}

export function guideContent(guide: Guide) {
  const cleaned = stripCheckMarkers(guide.body).trim();
  const lastHeading = cleaned.lastIndexOf("\n## ");
  if (lastHeading < 0) throw new Error(`Guide ${guide.slug} has no Rowbird section`);
  const main = cleaned.slice(0, lastHeading);
  const pitch = cleaned.slice(lastHeading + 1);
  const pitchBreak = pitch.indexOf("\n");
  return {
    main: linkGuideTopics(guide, main),
    pitchHeading: pitch.slice(3, pitchBreak),
    pitchBody: pitch.slice(pitchBreak).trim(),
  };
}

export function guideUpdatedLabel(updated: string): string {
  const date = new Date(`${updated}T12:00:00Z`);
  return `Updated ${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date)}`;
}

/** Central author details; a placeholder bio is never rendered. */
export const GUIDE_AUTHOR: { name: string; bio: string; photo: string | null } = {
  name: "Dan Corcoran",
  bio: "Founder of Rowbird. Has shared Red Wings season tickets with family and friends since 2016–17, the last season at Joe Louis Arena, and on into Little Caesars Arena.",
  photo: "/guides/authors/dan-corcoran.jpg",
};

export function guideHeadingId(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

export function guideHeadings(guide: Guide) {
  return [...stripCheckMarkers(guide.body).matchAll(/^## (.+)$/gm)].map((match) => {
    const text = match[1] ?? "";
    return { text, id: guideHeadingId(text) };
  });
}

export function guidePlainText(guide: Guide): string {
  const body = stripCheckMarkers(guide.body)
    .replace(/\[screen:[^\]]+\]/g, "")
    .replace(/\[template-form\]/g, "")
    .replace(/\[(?:agreement-template|policy-template|calculator)\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\|?\s*:?-{3,}.*$/gm, "")
    .replace(/\n{3,}/g, "\n\n").trim();
  return `${guide.h1}\nhttps://rowbird.app/guides/${guide.slug}\nBy ${GUIDE_AUTHOR.name} · ${guideUpdatedLabel(guide.updated)}\n\nQuick answer\n${guide.answer}\n\nKey takeaways\n${guide.takeaways.map((text) => `- ${text}`).join("\n")}\n\n${guide.summary}\n\n${body}\n\nFrequently asked questions\n${guide.faq.map((item) => `${stripCheckMarkers(item.q)}\n${stripCheckMarkers(item.a)}`).join("\n\n")}`;
}
