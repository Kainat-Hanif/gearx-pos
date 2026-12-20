// Billing rules used by the POS page (cart subtotal, 18% GST and grand total)

export const GST_RATE = 0.18;

export type CartLine = { price: number; quantity: number };

export function calculateTotals(cart: CartLine[], discount = 0) {
  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const tax = Math.round(subtotal * GST_RATE); // 18% GST
  const grandTotal = subtotal - discount + tax;
  return { subtotal, discount, tax, grandTotal };
}
