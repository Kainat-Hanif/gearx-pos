import { test, Page } from "@playwright/test";
import { cartAmount, expect } from "./helpers";

// These tests replace the backend with mocked responses (page.route),
// so the frontend can be tested with fixed data and with server failures.

const fakeParts = [
  { _id: "64b000000000000000000001", name: "Mock Brake Shoe", sku: "MOCK-01", categoryName: "Brakes", cost: 300, price: 500, stock: 20 },
  { _id: "64b000000000000000000002", name: "Mock Spark Plug", sku: "MOCK-02", categoryName: "Engine", cost: 150, price: 250, stock: 15 },
];

async function openPosAsCashier(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("gearx_token", "mock-token");
    localStorage.setItem("userRole", "Cashier");
    localStorage.setItem("username", "cashier");
  });
  await page.route("**/api/setup/customers", (route) => route.fulfill({ json: { success: true, data: [] } }));
}

test("E2E-07 (mock): POS shows the mocked parts and calculates the bill", async ({ page }) => {
  await openPosAsCashier(page);
  await page.route("**/api/inventory/products", (route) => route.fulfill({ json: { success: true, data: fakeParts } }));

  await page.goto("/pos");
  await expect(page.getByText("Mock Brake Shoe")).toBeVisible();
  await expect(page.getByText("Mock Spark Plug")).toBeVisible();

  await page.getByRole("button", { name: "Add to cart" }).nth(0).click();
  await page.getByRole("button", { name: "Add to cart" }).nth(1).click();

  expect(await cartAmount(page, "Subtotal")).toBe(750);
  expect(await cartAmount(page, "GST (18%)")).toBe(135);
  expect(await cartAmount(page, "Grand Total")).toBe(885);
});

test("E2E-08 (mock): Empty inventory shows a message", async ({ page }) => {
  await openPosAsCashier(page);
  await page.route("**/api/inventory/products", (route) => route.fulfill({ json: { success: true, data: [] } }));

  await page.goto("/pos");
  await expect(page.getByText("No matching spare parts found.")).toBeVisible();
});

test("E2E-09 (mock): Login shows an error when the server is down", async ({ page }) => {
  await page.route("**/api/auth/login", (route) => route.abort());

  await page.goto("/login");
  await page.locator("input[type='text']").fill("cashier");
  await page.locator("input[type='password']").fill("cashier123");
  await page.locator("button[type='submit']").click();

  await expect(page.getByText(/Cannot reach server/)).toBeVisible();
});
