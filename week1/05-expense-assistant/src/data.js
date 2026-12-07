/**
 * Starter data. All amounts are INR for one simulated month.
 */
export const starterExpenses = Object.freeze([
  { id: 1, category: "food", amount: 450 },
  { id: 2, category: "travel", amount: 1200 },
  { id: 3, category: "shopping", amount: 2500 },
  { id: 4, category: "food", amount: 800 },
  { id: 5, category: "entertainment", amount: 1500 },
  { id: 6, category: "travel", amount: 600 },
  { id: 7, category: "food", amount: 950 },
  { id: 8, category: "shopping", amount: 3000 },
  { id: 9, category: "utilities", amount: 1800 },
  { id: 10, category: "entertainment", amount: 700 },
].map(Object.freeze));

export const monthlyBudget = 20000;

/**
 * Creates an in-memory ledger (a fresh copy of the starter data).
 * Changes made by the bonus add_expense tool live only here and reset on restart.
 */
export function createLedger({ expenses = starterExpenses, budget = monthlyBudget } = {}) {
  return { expenses: expenses.map((e) => ({ ...e })), budget };
}
