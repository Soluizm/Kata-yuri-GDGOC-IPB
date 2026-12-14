import { askGemini } from "./src/lib/agent/gemini";

askGemini("Balas dengan satu kata: siap")
  .then(console.log)
  .catch(console.error);