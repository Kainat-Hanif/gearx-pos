import { Page, expect } from "@playwright/test";

export const API_URL = "http://localhost:5000/api";

export const users = {
  Admin: { username: "admin", password: "admin123" },
  Cashier: { username: "cashier", password: "cashier123" },
};

// Logs in through the real login page
export async function login(page: Page, role: "Admin" | "Cashier", password = users[role].password) {
  await page.goto("/login");
  await page.getByRole("button", { name: role, exact: true }).click();
  await page.locator("input[type='text']").fill(users[role].username);
  await page.locator("input[type='password']").fill(password);
  await page.locator("button[type='submit']").click();
}

// Reads a "Rs. 1,234" amount from the cart summary row with the given label
export async function cartAmount(page: Page, label: string) {
  const row = page.locator("div.flex.justify-between", { has: page.getByText(label, { exact: true }) }).last();
  const text = await row.locator("span").last().innerText();
  return Number(text.replace(/[^0-9]/g, ""));
}

export { expect };
