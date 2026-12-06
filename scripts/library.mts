// Draft library guides with the same agent the live site uses, then save them as committed JSON.
// The drafts are corrected by hand afterwards; every correction is logged in walks/verification-log.md.
// npx tsx --env-file=.env.local scripts/library.mts
import { promises as fs } from "fs";
import { runAgent } from "../src/lib/agent";
import { getRun } from "../src/lib/store";

const APPS: [slug: string, input: string][] = [
  ["github", "GitHub"],
  ["slack", "Slack"],
  ["gmail", "Gmail"],
  ["whatsapp", "WhatsApp Business Cloud API"],
  ["linkedin", "LinkedIn"],
];

const only = process.argv.slice(2);
for (const [slug, input] of APPS.filter(([s]) => !only.length || only.includes(s))) {
  await runAgent(`lib-${slug}`, input);
  const rec = await getRun(`lib-${slug}`);
  if (!rec || rec.status !== "done") {
    console.log(`${slug}: FAILED ${rec?.error}`);
    continue;
  }
  rec.slug = slug;
  rec.origin = "library";
  await fs.mkdir("data/library/drafts", { recursive: true });
  await fs.writeFile(`data/library/drafts/${slug}.json`, JSON.stringify(rec, null, 2));
  console.log(`${slug}: ${rec.guide!.verdict.difficulty} · ${rec.verify!.confirmed}/${rec.verify!.checked} confirmed · ${rec.stats!.ms}ms`);
}
