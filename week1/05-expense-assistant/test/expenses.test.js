/**
 * Business logic and tool tests against the brief's reference values. No AI involved.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createLedger, starterExpenses } from "../src/data.js";
import {
  addExpense,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from "../src/expenses.js";
import { createAddExpenseTool, createReadOnlyTools } from "../src/tools.js";

test("reference totals", () => {
  const ledger = createLedger();
  assert.equal(getTotalExpenses(ledger).total, 13500);
  const expected = { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 };
  for (const [category, amount] of Object.entries(expected)) {
    assert.equal(getCategoryExpenses(ledger, category).total, amount, category);
  }
});

test("breakdown groups by amount (not count) and finds shopping highest", () => {
  const b = getExpenseBreakdown(createLedger());
  assert.equal(b.total, 13500);
  assert.deepEqual(b.highestCategories, ["shopping"]);
  assert.deepEqual(b.categories[0], { category: "shopping", amount: 5500, sharePercent: 40.7 });
  assert.equal(b.categories.reduce((s, c) => s + c.amount, 0), 13500);
});

test("budget status and proposed purchase", () => {
  const ledger = createLedger();
  const s = getBudgetStatus(ledger);
  assert.equal(s.budget, 20000);
  assert.equal(s.remaining, 6500);
  assert.equal(s.proposedPurchase, undefined);
  const p = getBudgetStatus(ledger, 8000).proposedPurchase;
  assert.deepEqual(p, { amount: 8000, remainingAfterPurchase: -1500, withinBudget: false, exceedsBudgetBy: 1500 });
  assert.equal(getBudgetStatus(ledger, 6500).proposedPurchase.withinBudget, true);
});

test("category normalization and unknown categories", () => {
  const ledger = createLedger();
  assert.equal(getCategoryExpenses(ledger, "  FOOD ").total, 2200);
  assert.equal(getCategoryExpenses(ledger, "foods").total, 2200);
  const rent = getCategoryExpenses(ledger, "rent");
  assert.equal(rent.found, false);
  assert.ok(rent.recordedCategories.includes("food"));
});

test("empty data and exceeded budget", () => {
  const empty = createLedger({ expenses: [] });
  assert.equal(getTotalExpenses(empty).total, 0);
  assert.deepEqual(getExpenseBreakdown(empty).highestCategories, []);
  const over = createLedger({ expenses: [{ id: 1, category: "rent", amount: 25000 }] });
  assert.equal(getBudgetStatus(over).remaining, -5000);
  assert.equal(getBudgetStatus(over).overBudget, true);
});

test("read-only functions never mutate data", () => {
  const ledger = createLedger();
  const before = JSON.stringify(ledger);
  getTotalExpenses(ledger); getExpenseBreakdown(ledger); getBudgetStatus(ledger, 100); getCategoryExpenses(ledger, "food");
  assert.equal(JSON.stringify(ledger), before);
  assert.ok(Object.isFrozen(starterExpenses));
});

test("bonus addExpense validates and only touches its own ledger", () => {
  const ledger = createLedger();
  for (const amount of [0, -5, NaN, Infinity, "100"]) {
    assert.throws(() => addExpense(ledger, { category: "food", amount }));
  }
  assert.throws(() => addExpense(ledger, { category: " ", amount: 10 }));
  const r = addExpense(ledger, { category: "Food", amount: 300 });
  assert.deepEqual(r.added, { id: 11, category: "food", amount: 300 });
  assert.equal(r.newTotal, 13800);
  assert.equal(createLedger().expenses.length, 10); // fresh ledger unaffected
});

test("tools: names, schemas and invoke", async () => {
  const ledger = createLedger();
  const [total, category, breakdown, budget] = createReadOnlyTools(ledger);
  assert.deepEqual(
    [total.name, category.name, breakdown.name, budget.name],
    ["get_total_expenses", "get_category_expenses", "get_expense_breakdown", "get_budget_status"],
  );
  assert.equal(JSON.parse(await total.invoke({})).total, 13500);
  assert.equal(JSON.parse(await category.invoke({ category: "food" })).total, 2200);
  assert.deepEqual(JSON.parse(await breakdown.invoke({})).highestCategories, ["shopping"]);
  assert.equal(JSON.parse(await budget.invoke({ proposedAmount: 8000 })).proposedPurchase.exceedsBudgetBy, 1500);
  await assert.rejects(category.invoke({ category: 5 }));
  await assert.rejects(budget.invoke({ proposedAmount: -1 }));

  const add = createAddExpenseTool(ledger);
  await assert.rejects(add.invoke({ category: "food", amount: -10 }));
  assert.equal(JSON.parse(await add.invoke({ category: "food", amount: 100 })).newTotal, 13600);
});
