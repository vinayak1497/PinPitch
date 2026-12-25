import { expect, it, afterEach, vi } from "vitest";
import { samples } from "./domain";
import {
  brandedSite,
  matchesPage,
  peerCategories,
  peersForBrief,
  sampleResearch,
  webUrl,
} from "./research";
import { collectResearch, reviewSignal } from "./research-providers";
const place = {
  ...samples[0],
  name: "Example Machinery",
  category: "Home Cleaning",
  address: "10 Market Lane, Thane",
};
const listing = {
  title: "Example Machinery in Thane",
  url: "https://catalog.example.com/example-machinery",
  content:
    "Example Machinery is a supplier of air cleaning devices, carpet cleaners.",
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("matches a business and a location, and distinguishes a directory from a branded site", () => {
  expect(matchesPage(place, listing)).toBe(true);
  expect(
    matchesPage(place, {
      ...listing,
      title: "Example Machinery in Pune",
      content: "Pune",
      url: "https://catalog.example.com/pune",
    }),
  ).toBe(false);
  expect(
    matchesPage(place, {
      ...listing,
      title: "Other Company in Thane",
      url: "https://example.com/other",
    }),
  ).toBe(false);
  expect(webUrl("javascript:alert(1)")).toBeUndefined();
  expect(brandedSite(place, [listing])).toBeUndefined();
  expect(
    brandedSite(place, [{ ...listing, url: "https://examplemachinery.com" }]),
  ).toBe("https://examplemachinery.com");
});
it("keeps business ratings with their publisher and suppresses conflicting and product ratings", () => {
  const review = {
    ...listing,
    content: "Customer reviews: 4.3 out of 5 based on 128 reviews.",
  };
  expect(reviewSignal(review)).toMatchObject({
    rating: 4.3,
    count: 128,
    source: review.url,
  });
  expect(
    reviewSignal({
      ...review,
      content: review.content + " 3.0 out of 5 based on 4 reviews.",
    })?.rating,
  ).toBeUndefined();
  expect(
    reviewSignal({
      ...review,
      url: "https://catalog.example.com/products/123",
    }),
  ).toBeUndefined();
});
it("compares distinct nearby entities and uses machinery peers for an equipment supplier", () => {
  expect(peerCategories(place, [])).toContain("industrial equipment");
  const peer = { ...samples[1], name: "Machine Tools" };
  expect(
    peersForBrief(place, [
      place,
      peer,
      { ...peer, id: "duplicate" },
      { ...peer, lat: 40 },
    ]),
  ).toHaveLength(1);
  expect(
    sampleResearch(samples[0], samples).brief?.reviews[0].publisher,
  ).toContain("Fictional");
});
it("retains grounded products and the place record without AI or an available reputation provider", async () => {
  vi.stubEnv("TAVILY_API_KEY", "fixture");
  vi.stubEnv("CLOUDFLARE_API_TOKEN", "");
  vi.stubEnv("NEXT_PUBLIC_GEOAPIFY_API_KEY", "");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (url.endsWith("/extract")) return Response.json({ results: [] });
      if (body.query.includes("reviews"))
        return new Response(null, { status: 503 });
      return Response.json({
        results: [
          {
            ...listing,
            title: listing.title + " - Supplier of air cleaning devices",
          },
        ],
      });
    }),
  );
  const r = await collectResearch(place, {
    reserve: async () => true,
    peers: async () => [],
  });
  expect(r.brief?.offerings.length).toBeGreaterThan(0);
  expect(r.brief?.reviews).toEqual([]);
  expect(r.brief?.notices.join(" ")).toMatch(/Review search was unavailable/);
  expect(r.analysis).toContain("air cleaning devices");
});
