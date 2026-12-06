// Pull exact sentences from official pages for hand-curated claims: npx tsx --env-file=.env.local scripts/quotes.mts <url> <kw1> <kw2> ...
import { extract } from "../src/lib/web";
const [url, ...kws] = process.argv.slice(2);
const t = ([...(await extract([url])).values()][0] ?? "").replace(/\s+/g, " ");
console.log("chars:", t.length);
for (const k of kws) {
  let i = -1, n = 0;
  while ((i = t.toLowerCase().indexOf(k.toLowerCase(), i + 1)) > -1 && n < 2) { console.log(`[${k}]`, t.slice(Math.max(0, i - 180), i + 220)); n++; }
}
