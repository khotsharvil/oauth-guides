import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { Guide } from "../src/lib/schema";
const c = new Anthropic();
try {
  const r = await c.messages.parse({
    model: "claude-sonnet-5-5", max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(Guide) },
    messages: [{ role: "user", content: "Write a minimal OAuth guide for a fictional app 'Foo'. Keep every field very short; 1 claim, 1 step per stage." }],
  });
  console.log(r.stop_reason, JSON.stringify(r.usage), r.parsed_output ? "PARSED" : "no parse");
} catch (e) { console.log("ERR", (e as Error).constructor.name, (e as Error).message.slice(0, 600)); }
