/**
 * Deterministic business logic — all arithmetic happens here in JavaScript, never in the LLM.
 * Every function takes a ledger ({ expenses, budget }) and does not mutate it,
 * except addExpense (bonus), which is only reachable after explicit authorization.
 */

export const CURRENCY = "INR";

const sum = (items) => items.reduce((acc, e) => acc + e.amount, 0);
const round1 = (n) => Math.round(n * 10) / 10;

export function normalizeCategory(category) {
  return String(category ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function recordedCategories(ledger) {
  return [...new Set(ledger.expenses.map((e) => e.category))];
}

/** Resolves user wording ("Food", "foods") to a recorded category, or null. */
function resolveCategory(ledger, category) {
  const wanted = normalizeCategory(category);
  const known = recordedCategories(ledger);
  if (known.includes(wanted)) return wanted;
  if (wanted.endsWith("s") && known.includes(wanted.slice(0, -1))) return wanted.slice(0, -1);
  if (known.includes(`${wanted}s`)) return `${wanted}s`;
  return null;
}

export function getTotalExpenses(ledger) {
  return { currency: CURRENCY, total: sum(ledger.expenses), transactionCount: ledger.expenses.length };
}

export function getCategoryExpenses(ledger, category) {
  const resolved = resolveCategory(ledger, category);
  if (!resolved) {
    return {
      found: false,
      category: normalizeCategory(category),
      message: "No expenses are recorded for this category.",
      recordedCategories: recordedCategories(ledger),
    };
  }
  const items = ledger.expenses.filter((e) => e.category === resolved);
  return { found: true, currency: CURRENCY, category: resolved, total: sum(items), transactionCount: items.length };
}

export function getExpenseBreakdown(ledger) {
  const byCategory = new Map();
  for (const e of ledger.expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);

  const total = sum(ledger.expenses);
  const categories = [...byCategory.entries()]
    .map(([category, amount]) => ({ category, amount, sharePercent: total ? round1((amount / total) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));

  const top = categories[0]?.amount;
  return {
    currency: CURRENCY,
    total,
    categories,
    // Array to handle ties honestly.
    highestCategories: categories.filter((c) => c.amount === top).map((c) => c.category),
  };
}

export function getBudgetStatus(ledger, proposedAmount) {
  const total = sum(ledger.expenses);
  const remaining = ledger.budget - total;
  const status = {
    currency: CURRENCY,
    budget: ledger.budget,
    totalSpent: total,
    remaining,
    percentUsed: ledger.budget ? round1((total / ledger.budget) * 100) : 0,
    overBudget: remaining < 0,
  };
  if (proposedAmount !== undefined && proposedAmount !== null) {
    const remainingAfter = remaining - proposedAmount;
    status.proposedPurchase = {
      amount: proposedAmount,
      remainingAfterPurchase: remainingAfter,
      withinBudget: remainingAfter >= 0,
      exceedsBudgetBy: remainingAfter < 0 ? -remainingAfter : 0,
    };
  }
  return status;
}

/** BONUS — mutates the in-memory ledger. Validation is enforced here, not by the model. */
export function addExpense(ledger, { category, amount }) {
  const cat = normalizeCategory(category);
  if (!cat || cat.length > 50) throw new Error("category must be a non-empty string up to 50 characters");
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("amount must be a positive finite number");
  }
  const id = ledger.expenses.reduce((max, e) => Math.max(max, e.id), 0) + 1;
  const expense = { id, category: cat, amount: Math.round(amount * 100) / 100 };
  ledger.expenses.push(expense);
  return { added: expense, newTotal: sum(ledger.expenses), remaining: ledger.budget - sum(ledger.expenses) };
}
