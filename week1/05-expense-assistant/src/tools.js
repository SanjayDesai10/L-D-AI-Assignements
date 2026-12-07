/**
 * Four independent read-only tools + one bonus write tool, each wrapped with tool() and Zod.
 * Tools are created for a given ledger so tests can use their own data.
 */
import { tool } from "langchain";
import * as z from "zod";
import {
  addExpense,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from "./expenses.js";

const logTool = (name, args, result) =>
  console.log(`[tool] ${name} ${JSON.stringify(args)} -> ${JSON.stringify(result)}`);

export function createReadOnlyTools(ledger) {
  const totalTool = tool(
    async () => {
      const result = getTotalExpenses(ledger);
      logTool("get_total_expenses", {}, result);
      return JSON.stringify(result);
    },
    {
      name: "get_total_expenses",
      description: "Returns the total amount spent this month (INR) across all categories.",
      schema: z.object({}),
    },
  );

  const categoryTool = tool(
    async ({ category }) => {
      const result = getCategoryExpenses(ledger, category);
      logTool("get_category_expenses", { category }, result);
      return JSON.stringify(result);
    },
    {
      name: "get_category_expenses",
      description:
        "Returns the total spent (INR) in ONE spending category, e.g. food, travel, shopping. Returns found:false with the list of recorded categories if the category has no records.",
      schema: z.object({
        category: z.string().trim().min(1).max(50).describe("Spending category name, e.g. 'food'"),
      }),
    },
  );

  const breakdownTool = tool(
    async () => {
      const result = getExpenseBreakdown(ledger);
      logTool("get_expense_breakdown", {}, result);
      return JSON.stringify(result);
    },
    {
      name: "get_expense_breakdown",
      description:
        "Returns spending grouped by category (amount and % share, sorted highest first) plus the highest category. Use for 'where am I spending most', comparisons, and budgeting suggestions.",
      schema: z.object({}),
    },
  );

  const budgetTool = tool(
    async ({ proposedAmount }) => {
      const result = getBudgetStatus(ledger, proposedAmount);
      logTool("get_budget_status", { proposedAmount }, result);
      return JSON.stringify(result);
    },
    {
      name: "get_budget_status",
      description:
        "Returns the monthly budget, total spent and remaining balance (INR). If the user asks whether they can afford an additional purchase, pass it as proposedAmount to get the exact balance after it and by how much it would exceed the budget.",
      schema: z.object({
        proposedAmount: z
          .number()
          .positive()
          .max(1e9)
          .optional()
          .describe("Optional extra amount in INR the user is considering spending"),
      }),
    },
  );

  return [totalTool, categoryTool, breakdownTool, budgetTool];
}

/** BONUS — only registered on the agent used when the request explicitly authorizes changes. */
export function createAddExpenseTool(ledger) {
  return tool(
    async ({ category, amount }) => {
      const result = addExpense(ledger, { category, amount });
      logTool("add_expense", { category, amount }, result);
      return JSON.stringify({ ...result, note: "Stored in memory only; resets when the server restarts." });
    },
    {
      name: "add_expense",
      description:
        "Records a NEW expense in the in-memory ledger. Only call when the user explicitly asks to add/record an expense with a category and amount.",
      schema: z.object({
        category: z.string().trim().min(1).max(50).describe("Spending category, e.g. 'food'"),
        amount: z.number().positive().max(1e9).describe("Positive amount in INR"),
      }),
    },
  );
}
