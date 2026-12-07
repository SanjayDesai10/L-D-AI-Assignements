import { createApp } from "./app.js";
import { generateReply, model, provider } from "./gemini.js";

const PORT = Number(process.env.PORT) || 3001;

createApp({ generateReply }).listen(PORT, () => {
  console.log(`Customer Support Assistant running on http://localhost:${PORT}`);
  console.log(`Provider: ${provider} | Model: ${model}`);
  console.log(`POST http://localhost:${PORT}/support/reply`);
});
