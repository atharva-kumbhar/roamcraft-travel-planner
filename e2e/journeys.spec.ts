import { test, expect } from "@playwright/test";
test("build, edit, save, retrieve and share a sample journey", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Where to next?" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Plan a journey", exact: true })
    .click();
  await page.getByRole("button", { name: "Open sample itinerary" }).click();
  await expect(
    page.getByRole("heading", { name: "A little lost in Kyoto" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit A quiet start at Kiyomizu-dera" })
    .click();
  await page
    .getByLabel("Activity", { exact: true })
    .fill("Morning at the temple");
  await page.getByRole("button", { name: "Keep changes" }).click();
  await expect(
    page.getByRole("heading", { name: "Morning at the temple" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: /Day 2/ }).click();
  await expect(
    page.getByRole("heading", { name: "Bamboo paths & river light" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save journey" }).click();
  await page.getByRole("button", { name: /Saved trips/ }).click();
  await page.reload();
  await page.getByRole("button", { name: /Saved trips/ }).click();
  await page.getByRole("button", { name: /A little lost in Kyoto/ }).click();
  await expect(
    page.getByRole("heading", { name: "Morning at the temple" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy snapshot link" }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("#trip=");
  await page.goto(link);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Morning at the temple" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save journey" }).click();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("roamcraft.trips") || "[]").length,
    ),
  ).toBe(2);
});
test("mobile dashboard has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Where to next?" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name: "Discover", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Follow your curiosity." }),
  ).toBeVisible();
});
