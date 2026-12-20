import { describe, test, expect } from "vitest";
import { calculateTotals, GST_RATE } from "../lib/billing";

describe("calculateTotals (POS billing)", () => {
  test("UT-01: GST rate is 18%", () => {
    expect(GST_RATE).toBe(0.18);
  });

  test("UT-02: empty cart gives all totals as 0", () => {
    expect(calculateTotals([])).toEqual({ subtotal: 0, discount: 0, tax: 0, grandTotal: 0 });
  });

  test("UT-03: one item - Chain Sprocket Kit Rs. 4,100", () => {
    const totals = calculateTotals([{ price: 4100, quantity: 1 }]);
    expect(totals.subtotal).toBe(4100);
    expect(totals.tax).toBe(738);
    expect(totals.grandTotal).toBe(4838);
  });

  test("UT-04: several items with quantities are added correctly", () => {
    const totals = calculateTotals([
      { price: 480, quantity: 2 },
      { price: 70, quantity: 3 },
    ]);
    expect(totals.subtotal).toBe(1170);
    expect(totals.tax).toBe(211); // 210.6 rounded
    expect(totals.grandTotal).toBe(1381);
  });

  test("UT-05: GST is rounded to the nearest rupee", () => {
    expect(calculateTotals([{ price: 70, quantity: 1 }]).tax).toBe(13); // 12.6 -> 13
  });

  test("UT-06: discount is subtracted from the grand total", () => {
    const totals = calculateTotals([{ price: 1000, quantity: 1 }], 100);
    expect(totals.grandTotal).toBe(1080); // 1000 - 100 + 180
  });
});
