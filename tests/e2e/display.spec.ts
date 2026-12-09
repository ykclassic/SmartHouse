import { expect, test } from "@playwright/test";

const sessionId = "3a2e2ef2-82a6-4b22-9a44-7b1e21b61a10";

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
  ).toBeEnabled();
});

test("display reports rejected credentials without echoing them in the error", async ({ page }) => {
  await page.route("**/*", async (route) => {
    const request = route.request();
    const requestUrl = new URL(request.url());
    if (
      request.method() === "POST" &&
      requestUrl.pathname === `/api/realtime/display/${sessionId}`
    ) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "UNAUTHENTICATED", message: "Display credential is invalid or expired." },
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto("/display");
  await page.getByLabel("House session ID").fill(sessionId);
  await page.getByLabel("Display credential").fill("invalid-test-credential");

  const rejectedResponse = page.waitForResponse((response) =>
    response.url().endsWith(`/api/realtime/display/${sessionId}`) &&
    response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Connect display" }).click();
  const response = await rejectedResponse;
  expect(response.status()).toBe(401);

  const alert = page.getByRole("alert");
  await expect(alert).toHaveText("Display credential is invalid or expired.");
  await expect(alert).not.toContainText("invalid-test-credential");
});

test("display connection form remains usable at a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/display");

  await expect(page.getByLabel("House session ID")).toBeVisible();
  await expect(page.getByLabel("Display credential")).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect display" })).toBeVisible();
});
