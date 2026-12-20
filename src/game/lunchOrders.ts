type Method = 'cash' | 'card' | 'venmo';
type Drink = 'water' | 'soda' | 'none';

// Draw without replacement so even short shifts have variety.
function drawFrom<T>(choices: readonly T[]) {
  const remaining: T[] = [];
  return () => {
    if (!remaining.length) remaining.push(...choices);
    return remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0];
  };
}

export function lunchOrders(level = 0) {
  // One shared order per five eligible customers, rising to one per two.
  const forTwo = drawFrom(Array.from({ length: 6 - level }, (_, i) => level > 0 && i === 0));
  const main = drawFrom(['chicken', 'lamb', 'falafel', 'combo'] as const);
  const sauces = drawFrom([
    { white: 1, hot: 0 }, { white: 0, hot: 1 },
    { white: 1, hot: 1 }, { white: 2, hot: 0 },
  ]);
  const firstShiftMeal = () => ({ item: main(), ...sauces() });
  const method = drawFrom<Method>(['cash', 'card', 'venmo']);
  const withDrink = drawFrom([true, false]);
  const beverage = drawFrom<Drink>(['water', 'soda']);
  const drink = (): Drink => withDrink() ? beverage() : 'none';
  let lastChange = 0;

  function payment(total: number, cashOnly = false) {
    const choice = cashOnly ? 'cash' : method();
    if (choice !== 'cash') return choice;
    // A pair of platters can cost more than $20.
    const offers = [Math.ceil(total / 100) * 100, 1000, 1500, 2000];
    if (total >= 1500) offers.push(2500, 3000);
    const amounts = [...new Set(offers)].filter(c => c > total && c - total !== lastChange);
    const paid = amounts[Math.floor(Math.random() * amounts.length)];
    lastChange = paid - total;
    return paid;
  }

  return { firstShiftMeal, forTwo, drink, payment };
}
