import { createApp } from "./app.js";
import { agent, modelName, provider } from "./agent.js";

const PORT = Number(process.env.PORT) || 3003;

createApp({ agent }).listen(PORT, () => {
  console.log(`Career Research Assistant running on http://localhost:${PORT}`);
  console.log(`Provider: ${provider} | Model: ${modelName} | Tools: tavily_search`);
  console.log(`POST http://localhost:${PORT}/career/analyze`);
});
