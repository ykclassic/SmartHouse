import { expect, test } from "@playwright/test";

test("display requests an authorized session credential before rendering", async ({ page }) => {
  await page.goto("/display");

  await expect(
    page.getByRole("heading", { name: "SmartHouse · Display" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Connect an authorized display" }),
  ).toBeVisible();

  await expect(page.getByLabel("House session ID")).toBeVisible();
  await expect(page.getByLabel("Display credential")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect display" }),
  ).toBeDisabled();
});

test("display reports rejected credentials without exposing the credential", async ({ page }) => {
  await page.route("**/api/realtime/display/**", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }

    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "UNAUTHORIZED", message: "Display credential is invalid or expired." },
      }),
    });
  });

  await page.goto("/display");
  await page.getByLabel("House session ID").fill("test-house-session");
  await page.getByLabel("Display credential").fill("invalid-test-credential");
  await page.getByRole("button", { name: "Connect display" }).click();

  await expect(
    page.getByRole("alert"),
  ).toHaveText("Display credential is invalid or expired.");
  await expect(page.getByLabel("Display credential")).toHaveValue("invalid-test-credential");
});

test("display connection form remains usable at a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/display");

  await expect(page.getByLabel("House session ID")).toBeVisible();
  await expect(page.getByLabel("Display credential")).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect display" })).toBeVisible();
});
