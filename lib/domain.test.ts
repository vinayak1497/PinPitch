import { it, expect } from "vitest";
import { samples, distance, peersFor, classify, rank } from "./domain";
it("uses km and excludes self and distant peers", () => {
  const p = samples[0];
  expect(distance(p, [p.lat + 1, p.lng])).toBeCloseTo(111.195, 2);
  expect(peersFor(p, [p, { ...p, id: "far", lat: p.lat + 1 }])).toEqual([]);
});
it("recognises refusal before interest", () => {
  expect(classify("not interested")).toBe("Lost");
  expect(classify("Interested but remove me")).toBe("Do not contact");
  expect(classify("how much?")).toBe("Replied");
});
it("explains a full score", () => {
  const p = samples[0];
  expect(rank(p, [samples[28]], 0, 5, "bakery", "Owner confirmed").total).toBe(
    100,
  );
});
