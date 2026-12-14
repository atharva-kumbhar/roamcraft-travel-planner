import { test, expect } from "@playwright/test";
import { fixtureTrip } from "./fixture";

test("signed-in trip generation, editing, regeneration, saving and snapshot sharing", async ({
  page,
}) => {
  const user = {
    id: "592e50a2-cbb0-47e7-9f21-69bd86149a8a",
    email: "traveler@example.com",
    aud: "authenticated",
    role: "authenticated",
    app_metadata: { provider: "email" },
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token =
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    ) +
    "." +
    Buffer.from(
      JSON.stringify({ sub: user.id, exp, role: "authenticated" }),
    ).toString("base64url") +
    ".test-signature";
  await page.addInitScript(
    ({ user, token, exp }) =>
      localStorage.setItem(
        "sb-roamcraft-test-auth-token",
        JSON.stringify({
          access_token: token,
          refresh_token: "test-refresh-token",
          expires_at: exp,
          expires_in: 3600,
          token_type: "bearer",
          user,
        }),
      ),
    { user, token, exp },
  );
  await page.route("https://roamcraft-test.supabase.co/auth/v1/user", (route) =>
    route.fulfill({ json: user }),
  );
  await page.route(
    "https://roamcraft-test.supabase.co/rest/v1/trips*",
    (route) =>
      route.fulfill({
        status: route.request().method() === "POST" ? 201 : 200,
        json: [],
      }),
  );
  let submittedPreferences: Record<string, unknown> = {};
  let generated = 0,
    regenerated = 0;
  await page.route("**/api/generate", async (route) => {
    generated++;
    submittedPreferences = route.request().postDataJSON();
    await route.fulfill({ json: fixtureTrip() });
  });
  await page.route("**/api/recommendations", (route) =>
    route.fulfill({
      json: {
        ideas: [
          {
            title: "Temple walk",
            category: "Culture",
            description: "An accessible morning stroll.",
            location: "Higashiyama",
            estimated_cost: 5,
          },
        ],
      },
    }),
  );
  await page.route("**/api/regenerate-day", async (route) => {
    regenerated++;
    await route.fulfill({
      json: { ...fixtureTrip().days[1], title: "A slower afternoon" },
    });
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Plan a journey", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Explore sample" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel(/The feeling/).selectOption("Luxury");
  await page.getByLabel("Dietary needs", { exact: true }).fill("Vegetarian");
  await page
    .getByLabel("Mobility & accessibility needs")
    .fill("Step-free access");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Find personalized ideas" }).click();
  await page.getByRole("button", { name: /Temple walk/ }).click();
  await page.getByRole("button", { name: "Craft my itinerary" }).click();
  await expect(
    page.getByRole("heading", { name: "Kyoto test journey" }),
  ).toBeVisible();
  expect(generated).toBe(1);
  expect(submittedPreferences.vibe).toBe("Luxury");
  expect(submittedPreferences.dietary_needs).toBe("Vegetarian");
  expect(submittedPreferences.mobility_needs).toBe("Step-free access");
  expect(submittedPreferences.must_sees).toEqual(["Temple walk"]);
  await page.getByRole("button", { name: "Edit Morning temple visit" }).click();
  await page.getByLabel("Activity", { exact: true }).fill("My morning visit");
  await page.getByRole("button", { name: "Keep changes" }).click();
  await expect(
    page.getByRole("heading", { name: "My morning visit" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: /Day 2/ }).click();
  await page.getByRole("button", { name: "Regenerate day" }).click();
  await expect(
    page.getByRole("heading", { name: "A slower afternoon" }),
  ).toBeVisible();
  expect(regenerated).toBe(1);
  await page.getByRole("button", { name: "Save journey" }).click();
  await expect(page.getByRole("status")).toContainText("saved to your cloud");
  await page.getByRole("button", { name: /Saved trips/ }).click();
  await page.getByRole("button", { name: /Kyoto test journey/ }).click();
  await expect(
    page.getByRole("heading", { name: "My morning visit" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy snapshot link" }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("#trip=");
  await page.goto(link);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "My morning visit" }),
  ).toBeVisible();
});

test("generation requires sign-in and never produces a sample", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Plan a journey", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Craft my itinerary" }).click();
  await expect(
    page.getByRole("heading", { name: "Keep your journeys close." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "A little lost in Kyoto" }),
  ).toHaveCount(0);
});

test("mobile dashboard has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name: "Discover", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Follow your curiosity." }),
  ).toBeVisible();
  await page.goto("/");
  await page
    .getByRole("button", { name: "Plan a journey", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByLabel("Dietary needs", { exact: true })).toBeVisible();
  expect(
    await page
      .getByRole("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  ).toBe(true);
});
