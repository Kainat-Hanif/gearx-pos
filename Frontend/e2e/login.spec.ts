import { test } from "@playwright/test";
import { login, expect } from "./helpers";

test.describe("Login workflow", () => {
  test("E2E-01: Admin logs in and reaches the Admin Dashboard", async ({ page }) => {
    await login(page, "Admin");

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible();
  });

  test("E2E-02: Wrong password shows an error and stays on the login page", async ({ page }) => {
    await login(page, "Admin", "wrongPass1");

    await expect(page.getByText("Invalid username or password")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
