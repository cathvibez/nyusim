// The HUD shows whole dollars. Receipts and confirmation screens keep cents.
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatMoney(amount: number, decimals: 0 | 2 = 2) {
  return (decimals === 0 ? whole : cents).format(amount);
}
