import { test } from "@playwright/test";
import { login, cartAmount, expect, API_URL } from "./helpers";

test("E2E-06: Cashier completes a cash sale and it appears in Sales History", async ({ page, request }) => {
  await login(page, "Cashier");
  await expect(page).toHaveURL(/\/pos/);

  // Clear any old cart, then pick the first part that has normal stock
  await page.getByRole("button", { name: "Clear Cart" }).click();

  const card = page
    .locator("div.rounded-2xl", { has: page.getByRole("button", { name: "Add to cart" }) })
    .filter({ hasText: "In stock:" })
    .first();
  const priceText = await card.locator("span", { hasText: "Rs." }).first().innerText();
  const price = Number(priceText.replace(/[^0-9]/g, ""));
  await card.getByRole("button", { name: "Add to cart" }).click();

  // Cart totals: subtotal, 18% GST, grand total
  const gst = Math.round(price * 0.18);
  expect(await cartAmount(page, "Subtotal")).toBe(price);
  expect(await cartAmount(page, "GST (18%)")).toBe(gst);
  expect(await cartAmount(page, "Grand Total")).toBe(price + gst);

  // Pay and print the invoice
  await page.getByRole("button", { name: "PAY CASH / PRINT INVOICE" }).click();
  await expect(page).toHaveURL(/\/receipt\/INV-/);
  const invoiceId = page.url().split("/receipt/")[1];

  // The sale is listed in Sales History
  await page.goto("/sales");
  await page.getByPlaceholder("Search invoice # or customer").fill(invoiceId);
  await expect(page.locator("tbody tr").first()).toContainText(invoiceId);

  // Clean-up: delete the test sale through the API (this also restores the stock)
  const sales = await (await request.get(`${API_URL}/sales`)).json();
  const sale = sales.data.find((s: { invoiceId: string }) => s.invoiceId === invoiceId);
  const del = await request.delete(`${API_URL}/sales/${sale._id}`);
  expect(del.ok()).toBeTruthy();
});
