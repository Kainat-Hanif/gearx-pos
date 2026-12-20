import { test } from "@playwright/test";
import { login, expect } from "./helpers";

test.describe("Cashier access restriction", () => {
  test("E2E-03: Cashier lands on POS and the Dashboard link is locked", async ({ page }) => {
    await login(page, "Cashier");

    await expect(page).toHaveURL(/\/pos/);
    await expect(page.getByText("Locked")).toBeVisible();

    await page.getByRole("link", { name: /Dashboard/ }).click();
    await expect(page.getByText("Access Denied!")).toBeVisible();
    await expect(page).toHaveURL(/\/pos/);
  });

  test("E2E-04: Cashier typing the Dashboard URL is blocked and sent back to POS", async ({ page }) => {
    await login(page, "Cashier");
    await expect(page).toHaveURL(/\/pos/);

    const messages: string[] = [];
    page.on("dialog", async (dialog) => {
      messages.push(dialog.message());
      await dialog.accept();
    });

    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/pos/);
    expect(messages.join(" ")).toContain("Access Denied");
  });
});
