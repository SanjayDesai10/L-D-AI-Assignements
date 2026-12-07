/**
 * Expense agents: Gemini + four read-only tools.
 * A second agent (bonus) also has add_expense; the APP decides which agent to use,
 * so authorization is enforced in code, not by model instructions.
 */
import { createChatModel } from "./model.js";
import { createAgent } from "langchain";
import { createLedger } from "./data.js";
import { createAddExpenseTool, createReadOnlyTools } from "./tools.js";

export { modelName, provider } from "./model.js";

const llm = createChatModel({ temperature: 0.2 });

export const SYSTEM_PROMPT = `You are a personal budgeting assistant. All amounts are INR for the current month.

- Every number you state (totals, category amounts, remaining budget, differences) must come from a tool result. Never do arithmetic yourself and never estimate.
- Use as many tools as needed: combined questions (e.g. "highest category and budget left") need several tool calls.
- For "can I spend another X?" call get_budget_status with proposedAmount = X and report remainingAfterPurchase / exceedsBudgetBy exactly.
- If get_category_expenses returns found:false, say there are no recorded expenses in that category and list the recorded categories. Do not guess.
- Budgeting suggestions must reference the actual breakdown (name the categories and amounts). Clearly separate facts (from tools) from your advice, and keep advice practical and non-judgmental.
- Format money like "INR 13,500". Reply in short plain text.`;

const WRITE_ADDENDUM = `

The user has authorized changes for this request. You may call add_expense ONLY if the user explicitly asks to add or record a specific expense with a category and amount. After adding, report the new total and remaining budget from the tool result, and mention that the change is kept in memory only and resets when the server restarts.`;

export const ledger = createLedger();

export const agent = createAgent({
  model: llm,
  tools: createReadOnlyTools(ledger),
  systemPrompt: SYSTEM_PROMPT,
});

export const writeAgent = createAgent({
  model: llm,
  tools: [...createReadOnlyTools(ledger), createAddExpenseTool(ledger)],
  systemPrompt: SYSTEM_PROMPT + WRITE_ADDENDUM,
});
