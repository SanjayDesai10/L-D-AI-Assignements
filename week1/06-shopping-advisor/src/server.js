import { createApp } from "./app.js";
import { agent, modelName, provider } from "./agent.js";

const PORT = Number(process.env.PORT) || 3006;

createApp({ agent }).listen(PORT, () => {
  console.log(`Shopping Advisor Agent running on http://localhost:${PORT}`);
  console.log(`Provider: ${provider} | Model: ${modelName} | Tools: search_product, filter_products, check_stock, calculate_bundle_price, tavily_search`);
  console.log(`POST http://localhost:${PORT}/shopping/chat`);
});
