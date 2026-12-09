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
  await page.addInitScript((expectedSessionId: string) => {
    const nativeFetch = window.fetch.bind(window);
    (window as Window & { __displayCredentialPostCount?: number }).__displayCredentialPostCount = 0;

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const requestUrl = input instanceof Request
        ? input.url
        : input instanceof URL
          ? input.href
          : String(input);
      if (
        init?.method === "POST" &&
        new URL(requestUrl, window.location.origin).pathname ===
          `/api/realtime/display/${expectedSessionId}`
      ) {
        const target = window as Window & { __displayCredentialPostCount?: number };
        target.__displayCredentialPostCount = (target.__displayCredentialPostCount ?? 0) + 1;
        return new Response(
          JSON.stringify({
            error: { code: "UNAUTHENTICATED", message: "Display credential is invalid or expired." },
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        );
      }
      return nativeFetch(input, init);
    };
  }, sessionId);

  await page.goto("/display");
  await page.getByLabel("House session ID").fill(sessionId);
  await page.getByLabel("Display credential").fill("invalid-test-credential");
  await page.locator("form").evaluate((form) => (form as HTMLFormElement).requestSubmit());

  const alert = page.locator('p[role="alert"]');
  await expect(alert).toHaveText("Display credential is invalid or expired.");
  await expect(alert).not.toContainText("invalid-test-credential");
  await expect.poll(() =>
    page.evaluate(() =>
      (window as Window & { __displayCredentialPostCount?: number }).__displayCredentialPostCount ?? 0
    )
  ).toBe(1);
});

test("display connection form remains usable at a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/display");

  await expect(page.getByLabel("House session ID")).toBeVisible();
  await expect(page.getByLabel("Display credential")).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect display" })).toBeVisible();
});
