// Hand corrections to the agent's LinkedIn draft. The draft said every LinkedIn API needs partner approval
// (from a blog); LinkedIn's own docs list self-serve "Open Permissions". Quotes pulled 6 Dec 2026.
import { promises as fs } from "fs";
import type { Claim, GuideRecord } from "../src/lib/schema";

const rec: GuideRecord = JSON.parse(await fs.readFile("data/library/drafts/linkedin.json", "utf8"));
const g = rec.guide!;
const LA = "S20";
rec.sources.push({
  id: LA,
  url: "https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access",
  title: "LinkedIn (Microsoft Learn): Getting access to LinkedIn APIs",
  kind: "official",
  fetchedAt: new Date().toISOString(),
});
const src = (id: string, text: string, quote: string): Claim => ({ id, text, label: "sourced", sourceId: LA, quote, note: null });

// The blog's "everything is gated" claims contradict LinkedIn's own docs.
const contradicted = new Set(["c1", "c2"]);
g.claims = g.claims.map((c) =>
  contradicted.has(c.id)
    ? { ...c, label: "uncertain" as const, note: "Hand check: contradicted by LinkedIn's docs, which list Open Permissions available to all developers without approval (s1)." }
    : c,
);

g.claims = [
  src("s1", "Open Permissions are self-serve for every developer; nothing else is.", "Open Permissions are the only permissions that are available to all developers without special approval."),
  src("s2", "Most other permissions and partner programs need explicit approval from LinkedIn.", "Most permissions and partner programs require explicit approval from LinkedIn."),
  src("s3", "Open Permissions are added yourself from the Products tab after creating the app.", "may be added via self-service through the LinkedIn Developer Portal, under the Products tab on your application page."),
  src("s4", "Sign In with LinkedIn (OpenID Connect) gives the member's name, headline, photo and email.", "Retrieve authenticated member's name, headline, and photo."),
  src("s5", "Share on LinkedIn (w_member_social) lets your agent post, comment and like as the member.", "Post, comment and like posts on behalf of an authenticated member."),
  ...g.claims,
];

g.verdict = {
  difficulty: "gated",
  oneLiner:
    "Sign-in and posting as the user are self-serve and work within minutes. Anything more (company pages, richer profile data, messaging, ads, analytics) is a partner program you apply for, and approval isn't guaranteed.",
  topBlocker:
    "Partner programs: you apply and wait (community reports say weeks to months), with no guarantee. Check whether Open Permissions cover your agent before building.",
  claimIds: ["s1", "s2", "s5", "c13"],
};

g.permissions = [
  { agentDoes: "Sign the user in", scopes: ["openid", "profile", "email"], impact: "Open Permission: self-serve, no review.", claimIds: ["s1", "s4"] },
  { agentDoes: "Post, comment and like as the user", scopes: ["w_member_social"], impact: "Open Permission (Share on LinkedIn): self-serve, no review.", claimIds: ["s5"] },
  { agentDoes: "Manage company pages, read richer profile data, messaging, ads or analytics", scopes: ["partner-only scopes"], impact: "Needs a partner program application; may be refused or never answered.", claimIds: ["s2", "c13", "c14"] },
];

g.testStage.yourWork = "10-15 minutes";
g.testStage.waiting = "none";
g.testStage.requirements = ["A LinkedIn company page to associate the app with (required at app creation)"];
const products = {
  title: "Add the self-serve products",
  detail: "On the app's Products tab, add 'Sign In with LinkedIn using OpenID Connect' and/or 'Share on LinkedIn'. They're available immediately (labels from LinkedIn's docs; not walked).",
  who: "you" as const,
  link: "https://www.linkedin.com/developers/apps",
  claimIds: ["s3", "s4", "s5"],
};
g.testStage.steps = [...g.testStage.steps.filter((s) => !/partner|tier/i.test(s.title)), products];

g.goLive.yourWork = "none for Open Permissions; an application form for partner programs";
g.goLive.waiting = "none for Open Permissions; partner review weeks to months, may be refused (community reports)";
g.goLive.requirements = ["For partner programs: a concrete use case LinkedIn accepts; approval isn't guaranteed"];
g.goLive.steps = [
  {
    title: "Ship with Open Permissions",
    detail: "Sign-in and posting work for any LinkedIn member as soon as the products are added; there's no separate go-live review.",
    who: "agent",
    link: null,
    claimIds: ["s1"],
  },
  {
    title: "Only if you need more: apply to a partner program",
    detail: "Apply from the developer portal. Community reports describe initial review in 2-4 weeks and decisions taking up to 12 weeks, and many applications go unanswered. Build your agent so it degrades gracefully without these scopes.",
    who: "you",
    link: "https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access",
    claimIds: ["s2", "c13", "c14"],
  },
];

rec.origin = "library";
await fs.writeFile("data/library/linkedin.json", JSON.stringify(rec, null, 2));
console.log("linkedin library guide written:", g.claims.length, "claims");
