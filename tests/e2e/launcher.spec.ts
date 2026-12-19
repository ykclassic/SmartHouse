import { expect, test } from "@playwright/test";

test("launcher exposes the current SmartHouse entry points", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: /welcome to your smarthouse/i }),
  ).toBeVisible();

  await expect(
    page.getByRole("link", { name: /explore the 3d house/i }),
  ).toHaveAttribute("href", "/display");

  await expect(
    page.getByRole("link", { name: /open the remote/i }),
  ).toHaveAttribute("href", "/remote");

  await expect(
    page.getByRole("link", { name: /owner sign in/i }),
  ).toHaveAttribute("href", "/owner");
});
