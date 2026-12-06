import { readFileSync } from "fs";
const r = JSON.parse(readFileSync(".data/runs/calendly.json","utf8"));
for (const c of r.guide.claims) console.log(c.id, c.label, "|", c.text, "\n   Q:", c.quote, "\n   N:", c.note ?? "");
