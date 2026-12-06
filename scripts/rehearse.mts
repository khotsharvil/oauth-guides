// Rehearsal: run the live agent on apps it has never seen and record time, sources, verifier results and failures.
// npx tsx --env-file=.env.local scripts/rehearse.mts Notion Dropbox ...
import { promises as fs } from "fs";
import { runAgent } from "../src/lib/agent";
import { getRun, slugify } from "../src/lib/store";

const FILE = "walks/rehearsal.json";
const rows: Record<string, unknown>[] = JSON.parse(await fs.readFile(FILE, "utf8").catch(() => "[]"));
for (const input of process.argv.slice(2)) {
  const slug = `rehearse-${slugify(input)}`;
  await runAgent(slug, input);
  const r = (await getRun(slug))!;
  const official = r.sources.filter((s) => s.kind === "official").length;
  const row = {
    input,
    app: r.guide?.app.name ?? null,
    status: r.status,
    error: r.error,
    difficulty: r.guide?.verdict.difficulty ?? null,
    seconds: Math.round((r.stats?.ms ?? 0) / 1000),
    officialPages: official,
    claims: r.guide?.claims.length ?? 0,
    checked: r.verify?.checked ?? 0,
    confirmed: r.verify?.confirmed ?? 0,
    writer: r.writerModel ?? null,
    interpretation: r.guide?.app.interpretation ?? null,
  };
  rows.push(row);
  await fs.writeFile(FILE, JSON.stringify(rows, null, 2));
  console.log(JSON.stringify(row));
}
