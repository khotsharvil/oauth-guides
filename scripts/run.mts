// Run the agent from the terminal: npx tsx --env-file=.env.local scripts/run.ts "Calendly"
import { runAgent } from "../src/lib/agent";
import { getRun, slugify } from "../src/lib/store";

const input = process.argv.slice(2).join(" ");
const slug = slugify(input);
await runAgent(slug, input);
const rec = await getRun(slug);
for (const e of rec!.events) console.log(`[${e.step}] ${e.message}`);
console.log(rec!.status, rec!.error ?? "", JSON.stringify(rec!.stats));
if (rec!.guide) console.log(rec!.guide.verdict, rec!.verify?.downgraded);
