import { test } from "@playwright/test";
import { login, expect } from "./helpers";

test("E2E-05: Admin searches the inventory by SKU and only that part is shown", async ({ page }) => {
  await login(page, "Admin");
  await expect(page).toHaveURL(/\/dashboard/);

  await page.getByRole("link", { name: /Inventory Parts/ }).click();
  await expect(page.getByRole("heading", { name: "Inventory Parts" })).toBeVisible();

  const firstRow = page.locator("tbody tr").first();
  await expect(firstRow).toBeVisible();
  const sku = (await firstRow.locator("td").nth(1).innerText()).trim();

  await page.getByPlaceholder("Search name, SKU or barcode").fill(sku);

  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr").first()).toContainText(sku);
});
