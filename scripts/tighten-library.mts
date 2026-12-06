// Shorter verdict copy for the library guides (feedback: pages were long and hard to skim).
// Runs after the curate-*.mts scripts; the detail stays inside the collapsible sections.
import { promises as fs } from "fs";
import type { GuideRecord } from "../src/lib/schema";

type Short = { one: string; blocker: string; test: [string, string]; live: [string, string] };
const COPY: Record<string, Short> = {
  github: {
    one: "3 minutes, no review, works for any GitHub user. Company orgs must approve your app first.",
    blocker: "Org owners must approve your app before it sees company repos.",
    test: ["3 minutes", "none"],
    live: ["nothing extra", "none (org approval on the user's side)"],
  },
  slack: {
    one: "10 minutes and no review, even for other workspaces. Commercial apps are expected to get a reviewed Marketplace listing.",
    blocker: "Some workspaces only allow Marketplace-listed apps.",
    test: ["10 minutes", "none"],
    live: ["2 minutes unlisted", "none unlisted; Marketplace up to 10 weeks"],
  },
  gmail: {
    one: "Testing is quick. Going public depends on scope: sending needs Google's review; reading mail needs a yearly paid security audit.",
    blocker: "Reading email = restricted scope + annual security assessment.",
    test: ["15-20 minutes", "none"],
    live: ["a few hours of paperwork", "days (send) to weeks (read)"],
  },
  whatsapp: {
    one: "Test messages in minutes on Meta's test number. Going live means your own number, a display name and business verification.",
    blocker: "Switching from the test number to a real one.",
    test: ["15-30 minutes", "none"],
    live: ["1-2 hours + documents", "days for verification"],
  },
  linkedin: {
    one: "Sign-in and posting are self-serve. Anything more is a partner program that may never approve you.",
    blocker: "Partner-only permissions; approval isn't guaranteed.",
    test: ["10-15 minutes", "none"],
    live: ["none for sign-in/posting", "weeks to months for partner access"],
  },
};

for (const [slug, c] of Object.entries(COPY)) {
  const path = `data/library/${slug}.json`;
  const rec: GuideRecord = JSON.parse(await fs.readFile(path, "utf8"));
  const g = rec.guide!;
  g.verdict.oneLiner = c.one;
  g.verdict.topBlocker = c.blocker;
  [g.testStage.yourWork, g.testStage.waiting] = c.test;
  [g.goLive.yourWork, g.goLive.waiting] = c.live;
  await fs.writeFile(path, JSON.stringify(rec, null, 2));
}
console.log("tightened", Object.keys(COPY).length, "guides");
