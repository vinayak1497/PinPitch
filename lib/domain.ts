export type Place = {
  id: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  phone?: string;
  email?: string;
  social?: string;
  website?: string;
  source?: string;
  source_credits?: { dataset: string; license?: string }[];
  peer_web_share?: number;
};
export type Research = {
  brief?: import("./research").Brief;
  sources: { title: string; url: string }[];
  checked: string;
  analysis: string;
  ideas: string[];
  email: string;
  call: string;
};
export type Demo = {
  headline: string;
  body: string;
  theme: string;
  items: string[];
  slug?: string;
  expiry?: string;
  views?: number;
};
export type Lead = {
  place: Place;
  stage: string;
  notes?: string;
  follow?: string;
  value?: number;
  research?: Research;
  status?: string;
  demo?: Demo;
  history?: string[];
  thread?: string;
  meeting?: string;
  meetUrl?: string;
  eventId?: string;
};
export type Profile = {
  name: string;
  skills: string;
  portfolio: string;
  email: string;
  language: string;
};
export type Workspace = { leads: Record<string, Lead>; profile: Profile };
export const stages = [
  "Saved",
  "Researched",
  "Demo ready",
  "Contacted",
  "Replied",
  "Interested",
  "Meeting booked",
  "Proposal sent",
  "Won",
  "Lost",
  "Do not contact",
];
export const centres: Record<string, number[]> = {
  "Thane, Maharashtra": [19.2183, 72.9781],
  Naupada: [19.1917, 72.969],
  Majiwada: [19.214, 72.981],
  "Vartak Nagar": [19.2103, 72.9583],
  "Thane West": [19.2183, 72.9781],
};
const categories = [
  "Bakery",
  "Salon",
  "Café",
  "Fitness",
  "Boutique",
  "Education",
  "Florist",
];
const names = [
  "Butter & Bloom",
  "The Hair Studio",
  "Bean There",
  "Peak Fitness",
  "Sage & Silk",
  "Bright Path",
  "Petal House",
  "Crumb & Co",
  "Crown Salon",
  "Sunday Coffee",
  "Loop Pilates",
  "Loom Studio",
  "North Star Tutors",
  "Wildflower",
  "Sugar Lane",
  "The Trim Room",
  "Dawn Roasters",
  "Fit Foundry",
  "Thread Theory",
  "Arc Academy",
  "Stem & Soil",
  "Dough Street",
  "Mane & Co",
  "Slow Brew",
  "Forma Club",
  "Cloud Cotton",
  "Quest Learning",
  "The Flower Cart",
];
export const samples: Place[] = [
  ...names,
  ...[
    "Baker Street",
    "Mirror Room",
    "Coffee Yard",
    "The Gym",
    "Drape",
    "Focus Tutors",
    "Lotus Flowers",
  ],
].map((name, i) => ({
  id: "sample-" + i,
  name,
  category: categories[i % 7],
  address:
    ["Majiwada", "Vartak Nagar", "Naupada", "Thane West"][i % 4] + ", Thane",
  lat: 19.2183 + Math.sin(i * 1.7) * (0.005 + i * 0.00085),
  lng: 72.9781 + Math.cos(i * 1.7) * (0.005 + i * 0.00085),
  email: i % 4 !== 3 ? "hello" + i + "@example.com" : undefined,
  phone: i % 3 !== 1 ? "Demo number" : undefined,
  social: i % 2 ? "Social profile" : undefined,
  website: i >= 28 ? "https://example.com" : undefined,
  source: "Fictional example",
}));
export function distance(a: Place, [lat, lng]: number[]) {
  const rad = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.sin(((a.lat - lat) * rad) / 2) ** 2 +
          Math.cos(lat * rad) *
            Math.cos(a.lat * rad) *
            Math.sin(((a.lng - lng) * rad) / 2) ** 2,
      ),
    )
  );
}
export function rank(
  p: Place,
  peers: Place[],
  km: number,
  radius: number,
  skills: string,
  status?: string,
) {
  const terms = skills
    .toLowerCase()
    .split(/[,\s]+/)
    .filter(Boolean);
  const parts = {
    "Web presence":
      status === "Owner confirmed" ? 30 : status === "No match found" ? 20 : 10,
    "Contact options": p.phone && p.email ? 25 : p.phone || p.email ? 15 : 0,
    "Sector fit": terms.some((t) => p.category.toLowerCase().includes(t))
      ? 20
      : 10,
    "Nearby sites":
      p.peer_web_share !== undefined
        ? Math.round(15 * p.peer_web_share)
        : peers.length
          ? Math.round(
              (15 * peers.filter((x) => x.website).length) / peers.length,
            )
          : 0,
    Proximity: Math.max(0, Math.round(10 * (1 - km / radius))),
  };
  return { parts, total: Object.values(parts).reduce((a, b) => a + b, 0) };
}
export function peersFor(p: Place, list: Place[]) {
  const km = (v: Place) => distance(v, [p.lat, p.lng]);
  return list
    .filter((x) => x.category === p.category && x.id !== p.id && km(x) <= 2)
    .sort((a, b) => km(a) - km(b))
    .slice(0, 5);
}
export function ideas(p: Place) {
  return /bak|café|restaur|food|coffee/i.test(p.category)
    ? ["Mobile menu", "Custom orders", "Pickup enquiries"]
    : /salon|beaut|fitness|gym/i.test(p.category)
      ? ["Service guide", "Appointment requests", "Photo gallery"]
      : /educ|tutor/i.test(p.category)
        ? ["Course catalogue", "Trial classes", "Enquiry form"]
        : ["Digital catalogue", "Photo gallery", "WhatsApp enquiries"];
}
export function classify(text: string) {
  if (/unsubscribe|do not contact|stop emailing|remove me/i.test(text))
    return "Do not contact";
  if (/no thanks|not interested|not now|no thank you/i.test(text))
    return "Lost";
  if (/interested|let.s meet|sounds good|send pricing|let.s talk/i.test(text))
    return "Interested";
  return "Replied";
}
export const blank: Workspace = {
  leads: {},
  profile: {
    name: "",
    skills: "",
    portfolio: "",
    email: "",
    language: "English",
  },
};
export type Props = {
  sample: boolean;
  uid: string;
  data: Workspace;
  nav: (p: string) => void;
  save: (p: Place, l: Partial<Lead>) => void;
  write: (w: Workspace) => void;
};
