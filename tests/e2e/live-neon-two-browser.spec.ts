import { expect, test } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL;
const sessionId = process.env.SMARTHOUSE_ACCEPTANCE_SESSION_ID;
const controllerCredential = process.env.SMARTHOUSE_ACCEPTANCE_CONTROLLER_CREDENTIAL;
const displayCredential = process.env.SMARTHOUSE_ACCEPTANCE_DISPLAY_CREDENTIAL;
const allowMutation = process.env.SMARTHOUSE_ACCEPTANCE_ALLOW_MUTATION === "true";

const storageState = process.env.PLAYWRIGHT_STORAGE_STATE;

const configured = Boolean(
  baseURL &&
  sessionId &&
  controllerCredential &&
  displayCredential &&
  allowMutation,
);

test.describe("live Neon Realtime: independent controller and display browsers", () => {
  test.skip(!configured, "Set the live acceptance environment variables; see docs/live-two-browser-acceptance.md.");

  test("propagates a real controller mutation to a separate display over Neon Realtime", async ({ browser }) => {
    test.setTimeout(120_000);

    const contextOptions = storageState ? { storageState } : {};
    const controllerContext = await browser.newContext(contextOptions);
    const displayContext = await browser.newContext(contextOptions);
    const controllerPage = await controllerContext.newPage();
    const displayPage = await displayContext.newPage();
    const controllerSockets: string[] = [];
    const displaySockets: string[] = [];

    controllerPage.on("websocket", (socket) => controllerSockets.push(socket.url()));
    displayPage.on("websocket", (socket) => displaySockets.push(socket.url()));

    try {
      await controllerPage.goto(new URL("/remote", baseURL).toString());
      await controllerPage.getByLabel("House session ID").fill(sessionId!);
      await controllerPage.getByLabel("Controller credential").fill(controllerCredential!);
      await controllerPage.getByRole("button", { name: "Connect remote" }).click();

      await expect(controllerPage.getByText(/State version \d+/)).toBeVisible();
      await expect.poll(() => controllerSockets.length, { timeout: 30_000 }).toBeGreaterThan(0);

      await displayPage.goto(new URL("/display", baseURL).toString());
      await displayPage.getByLabel("House session ID").fill(sessionId!);
      await displayPage.getByLabel("Display credential").fill(displayCredential!);
      await displayPage.getByRole("button", { name: "Connect display" }).click();

      await expect(displayPage.getByText(/● live/)).toBeVisible({ timeout: 45_000 });
      await expect.poll(() => displaySockets.length, { timeout: 30_000 }).toBeGreaterThan(0);

      const diagnostics = displayPage.getByText("Display diagnostics");
      await diagnostics.click();
      const stateDump = displayPage.locator("details pre");

      const before = JSON.parse((await stateDump.textContent()) || "[]") as Array<Record<string, unknown>>;
      expect(before).toHaveLength(1);
      const initialVersion = Number(before[0].state_version);
      const initialPorchLight = Boolean(before[0].porch_light_on);

      const porchLight = controllerPage.getByRole("button", { name: /Porch light/ });
      await porchLight.click();

      await expect.poll(async () => {
        const rows = JSON.parse((await stateDump.textContent()) || "[]") as Array<Record<string, unknown>>;
        return rows[0]?.porch_light_on;
      }, { timeout: 20_000, message: "The independent display browser did not receive the controller mutation over Neon Realtime." })
        .toBe(!initialPorchLight);

      const after = JSON.parse((await stateDump.textContent()) || "[]") as Array<Record<string, unknown>>;
      expect(Number(after[0].state_version)).toBeGreaterThan(initialVersion);

      // Restore the fixture state so repeated runs do not accumulate mutations.
      await porchLight.click();
      await expect.poll(async () => {
        const rows = JSON.parse((await stateDump.textContent()) || "[]") as Array<Record<string, unknown>>;
        return rows[0]?.porch_light_on;
      }, { timeout: 20_000 }).toBe(initialPorchLight);
    } finally {
      await Promise.allSettled([controllerContext.close(), displayContext.close()]);
    }
  });
});
