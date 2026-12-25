import { distance, ideas, type Place, type Research } from "./domain";

export type Finding = { text: string; source: string };
export type Evidence = { title: string; url: string; excerpt: string };
export type ReviewSignal = {
  source: string;
  publisher: string;
  rating?: number;
  count?: number;
  observation?: string;
};
export type Opportunity = {
  feature: string;
  reason: string;
  benefit: string;
  question: string;
};
export type MapFacts = {
  hours?: string;
  website?: string;
  phone?: string;
  email?: string;
  source: string;
};
export type Brief = {
  version: 1;
  summarySource?: string;
  offerings: Finding[];
  audience: Finding[];
  candidateSite?: string;
  businessFacts?: Finding[];
  reviews: ReviewSignal[];
  opportunities: Opportunity[];
  mapFacts?: MapFacts;
  peers: {
    name: string;
    category: string;
    address: string;
    km: number;
    website?: string;
  }[];
  peerBasis: string;
  evidence: Evidence[];
  notices: string[];
};

export function webUrl(value?: string | null) {
  try {
    const url = new URL(value || "");
    if (
      ["http:", "https:"].includes(url.protocol) &&
      url.hostname.includes(".") &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {}
  return undefined;
}
export function host(url: string) {
  return new URL(url).hostname.replace(/^www\./, "");
}
export function words(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}
const businessWords = (s: string) =>
  words(s).filter(
    (w) =>
      !["and", "the", "pvt", "ltd", "private", "limited", "llp", "co"].includes(
        w,
      ),
  );
export function nameMatches(name: string, text: string) {
  const target = businessWords(name).join(" ");
  return (
    !!target &&
    (" " + businessWords(text).join(" ") + " ").includes(" " + target + " ")
  );
}
export function locality(p: Place) {
  return (
    p.address
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !/^\d+$/.test(s))
      .at(-1) || ""
  );
}
export function matchesPage(
  p: Place,
  page: { title: string; url: string; content: string },
) {
  if (!webUrl(page.url)) return false;
  // Directory category pages and product reviews can mention many businesses.
  const text = page.title + " " + page.content;
  const named =
    nameMatches(p.name, page.title) ||
    nameMatches(p.name, decodeURIPath(page.url));
  if (!named) return false;
  if (webUrl(p.website) && host(p.website!) === host(page.url)) return true;
  const locationWords = words(p.address).filter(
    (w) =>
      w.length >= 4 &&
      ![
        "road",
        "near",
        "west",
        "east",
        "india",
        "floor",
        "street",
        "opposite",
        "address",
        "unavailable",
        "highway",
        "junction",
        "marg",
        "maharashtra",
        "building",
        "nagar",
        "complex",
        "market",
        "lane",
      ].includes(w),
  );
  const tokens = new Set(words(text + " " + decodeURIPath(page.url)));
  return (
    locationWords.some((w) => tokens.has(w)) ||
    !!(
      p.phone &&
      p.phone.replace(/\D/g, "").length >= 8 &&
      text.replace(/[^\d]/g, "").includes(p.phone.replace(/\D/g, "").slice(-10))
    )
  );
}
function decodeURIPath(url: string) {
  try {
    return decodeURIComponent(new URL(url).pathname);
  } catch {
    return "";
  }
}

export function peersForBrief(p: Place, candidates: Place[]) {
  const seen = new Set([businessWords(p.name).join(" ")]);
  return candidates
    .map((peer) => ({ peer, km: distance(peer, [p.lat, p.lng]) }))
    .filter((x) => x.peer.id !== p.id && x.km <= 5)
    .sort((a, b) => a.km - b.km)
    .flatMap(({ peer, km }) => {
      const key = businessWords(peer.name).join(" ");
      if (!key || seen.has(key)) return [];
      seen.add(key);
      return [
        {
          name: peer.name,
          category: peer.category,
          address: peer.address,
          km,
          website: webUrl(peer.website),
        },
      ];
    })
    .slice(0, 5);
}
export function opportunityPlan(
  p: Place,
  offerings: Finding[],
  website?: string,
): Opportunity[] {
  const activity = [p.name, ...offerings.map((o) => o.text)].join(" ");
  const equipment =
    /machinery|industrial equipment|cleaning equipment|machine tools/i.test(
      activity,
    );
  const features = equipment
    ? ["Product specifications", "Request a quotation", "Parts and servicing"]
    : ideas(p);
  const service = /salon|beauty|fitness|gym/i.test(p.category);
  const food = /bakery|caf[eé]|food|restaurant/i.test(p.category);
  return [
    {
      feature: features[0],
      reason: website
        ? "Check how easily a visitor can compare the current offer."
        : "The place record lists no independent website. Confirm where customers see the full offer.",
      benefit: equipment
        ? "Let buyers compare machine capacity, dimensions and applications before calling."
        : food
          ? "Let customers check the menu and available options before visiting."
          : service
            ? "Help visitors choose a service and understand what it includes."
            : "Give customers a single page to compare the business’s main offerings.",
      question: equipment
        ? "Which specifications do buyers ask for before requesting a quote?"
        : "What information do customers ask you to send repeatedly?",
    },
    {
      feature: features[1],
      reason:
        "The available listings do not establish how enquiries are handled.",
      benefit: equipment
        ? "Collect the model, quantity and application with each quote request."
        : food
          ? "Collect date, quantity and pickup preferences in one order enquiry."
          : "Collect the customer’s requirements before the first conversation.",
      question:
        "How do you take enquiries today, and what details are usually missing?",
    },
    {
      feature: features[2],
      reason: "After-sale information and next steps need owner verification.",
      benefit: equipment
        ? "Route existing owners to the right spare part or service contact."
        : "Make the next step clear for returning customers.",
      question:
        "What should someone be able to do after they choose a product or service?",
    },
  ];
}
export function peerCategories(p: Place, offerings: Finding[]) {
  const context = [p.name, ...offerings.map((x) => x.text)].join(" ");
  if (
    /machinery|industrial equipment|cleaning equipment|machine tools/i.test(
      context,
    )
  )
    return ["machinery", "industrial equipment"];
  return [p.category];
}
export function brandedSite(p: Place, pages: { url: string; title: string }[]) {
  const terms = businessWords(p.name);
  return pages.find((page) => {
    if (!webUrl(page.url) || !nameMatches(p.name, page.title)) return false;
    const label = host(page.url).split(".")[0].replace(/-/g, "");
    return (
      label.length >= 5 &&
      (label === terms.join("") ||
        (terms.length > 1 && label === terms.slice(0, 2).join("")))
    );
  })?.url;
}
export function sampleResearch(p: Place, candidates: Place[]): Research {
  const bakery = p.category === "Bakery";
  const offerings = (
    bakery
      ? ["Fresh bakes", "Custom cake orders", "Pickup orders"]
      : [p.category + " services"]
  ).map((text) => ({ text, source: "sample" }));
  const opportunities = opportunityPlan(p, offerings);
  const brief: Brief = {
    version: 1,
    summarySource: "sample",
    offerings,
    audience: [
      {
        text: bakery
          ? "Neighbourhood shoppers and customers ordering for occasions"
          : "Local customers",
        source: "sample",
      },
    ],
    reviews: bakery
      ? [
          {
            publisher: "Fictional review listing",
            source: "sample",
            rating: 4.4,
            count: 18,
            observation:
              "The sample feedback mentions fresh bakes and questions about advance ordering.",
          },
        ]
      : [],
    opportunities,
    peers: peersForBrief(
      p,
      candidates.filter((x) => x.category === p.category),
    ),
    peerBasis: p.category,
    evidence: [],
    notices: ["Fictional research for the interactive sample."],
  };
  return {
    checked: new Date().toISOString(),
    analysis: bakery
      ? p.name +
        " is a neighbourhood bakery in " +
        p.address +
        ". Its sample menu includes fresh bakes and custom cakes for pickup."
      : p.name +
        " offers " +
        p.category.toLowerCase() +
        " services in " +
        p.address +
        ".",
    ideas: opportunities.map((x) => x.feature),
    email: "",
    call: "",
    sources: [],
    brief,
  };
}
