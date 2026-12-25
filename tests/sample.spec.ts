import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.context().route("https://**", (r) => r.abort());
});
test("freelancer journey without credentials", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto("/");
  await click("Try demo");
  await expect(page.locator(".lead")).toHaveCount(25);
  await page.locator(".leadopen").filter({ hasText: "Butter & Bloom" }).click();
  await click("Explore research");
  await click("Run sample research");
  await expect(
    page.getByText(/Its sample menu includes fresh bakes/),
  ).toBeVisible();
  await expect(page.getByText("4.4 / 5")).toBeVisible();
  await page.reload();
  await click("Research");
  await expect(page.getByText("4.4 / 5")).toBeVisible();
  await click("Create a concept");
  await click("Open demo studio");
  await page.getByLabel("Headline").fill("Made fresh in Thane");
  await click("Create local preview");
  const href = await page.getByText("Open preview").getAttribute("href");
  await click("Prepare pitch");
  await expect(page.getByLabel("Pitch", { exact: true })).toHaveValue(
    /demo\/sample-/,
  );
  await click("Simulate outreach");
  await page.locator(".tile").click();
  await click("Simulate positive reply");
  page.once("dialog", (d) => d.accept());
  await click("Classify reply");
  await expect(page.locator(".drawer select")).toHaveValue("Interested");
  await page.getByLabel(/Agreed meeting time/).fill("2099-02-02T14:15");
  await click("Simulate booking");
  await expect(page.getByRole("heading", { name: "Meetings" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Butter & Bloom")).toBeVisible();
  await click("Analytics");
  await expect(page.getByText("Won revenue")).toBeVisible();
  await page.goto(href!);
  await expect(page.getByText("Made fresh in Thane")).toBeVisible();
  expect(errors).toEqual([]);
});
test("mobile search and opt out", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/sample");
  await expect(page.locator(".lead")).toHaveCount(25);
  await page.getByLabel("Category", { exact: true }).fill("Bakery");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.locator(".lead")).toHaveCount(4);
  await page.getByRole("button", { name: "Save Butter & Bloom" }).click();
  await page.getByText("Pipeline", { exact: true }).click();
  await page.locator(".tile").click();
  await page.locator(".drawer select").selectOption("Do not contact");
  await expect(page.getByText("Simulate booking")).toHaveCount(0);
  await page.getByText("Close ×").click();
  await page.getByText("Discover", { exact: true }).click();
  await expect(
    page.locator(".leadopen").filter({ hasText: "Butter & Bloom" }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("map fallback when the style is offline", async ({ page }) => {
  await page.goto("/sample");
  await expect(page.getByText(/Street map unavailable/)).toBeVisible({
    timeout: 12000,
  });
  await page.locator(".relativeMap button").first().click();
  await expect(page.getByText("Business details")).toBeVisible();
});
test("landing radius, score filters and freelancer account navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Search radius").selectOption("3");
  await page
    .locator("form")
    .getByRole("button", { name: "Find leads" })
    .click();
  await expect(page).toHaveURL(/radius=3/);
  await page.goto("/sample/discover?radius=3");
  await expect(page.getByLabel("Radius", { exact: true })).toHaveValue("3");
  await page.getByLabel("Website status").selectOption("social");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.locator(".lead").first()).toBeVisible();
  await expect(page.locator(".lead .tag").first()).toHaveText("Social only");
  await page.getByLabel("Minimum opportunity score").selectOption("80");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByText("No matching leads here.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Freelancer account" }).click();
  await page.getByRole("menuitem", { name: "Profile & settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.locator(".links button")).toHaveCount(5);
});
