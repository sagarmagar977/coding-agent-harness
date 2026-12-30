import * as readline from "node:readline/promises";
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});
const model = process.env.MODEL || "auto/coding:free";
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const messages: OpenAI.ChatCompletionMessageParam[] = [];

while (true) {
  let input: string;
  try {
    input = await rl.question("> ");
  } catch {
    break;
  }
  if (!input.trim()) continue;
  messages.push({ role: "user", content: input });
  const res = await client.chat.completions.create({ model, max_tokens: 16000, messages });
  const msg = res.choices[0]?.message;
  if (!msg) continue;
  messages.push(msg);
  if (msg.content) console.log(msg.content);
}
