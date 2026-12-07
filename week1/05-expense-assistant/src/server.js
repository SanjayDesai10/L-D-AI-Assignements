import { createApp } from "./app.js";
import { agent, modelName, provider, writeAgent } from "./agent.js";

const PORT = Number(process.env.PORT) || 3005;

createApp({ agent, writeAgent }).listen(PORT, () => {
  console.log(`Smart Expense Assistant running on http://localhost:${PORT}`);
  console.log(`Provider: ${provider} | Model: ${modelName} | Tools: get_total_expenses, get_category_expenses, get_expense_breakdown, get_budget_status (+ add_expense when allowChanges=true)`);
  console.log(`POST http://localhost:${PORT}/expenses/chat`);
});
