import { createApp } from "./app.js";
import { createChatModel, modelName, provider } from "./model.js";

const PORT = Number(process.env.PORT) || 3002;

// One reusable chat model, created outside the request handler.
// Low temperature reduces (but does not eliminate) grading variation.
const llm = createChatModel({ temperature: 0.2 });

createApp({ llm }).listen(PORT, () => {
  console.log(`Interview Feedback System running on http://localhost:${PORT}`);
  console.log(`Provider: ${provider} | Model: ${modelName}`);
  console.log(`POST http://localhost:${PORT}/interview/evaluate`);
});
