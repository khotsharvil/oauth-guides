// Hand corrections to the agent's Slack draft, from the 6 Dec 2026 walk (walks/slack/walk-log.md)
// and a re-read of Slack's distribution docs. Each change is listed in walks/verification-log.md.
import { promises as fs } from "fs";
import type { Claim, GuideRecord } from "../src/lib/schema";

const rec: GuideRecord = JSON.parse(await fs.readFile("data/library/drafts/slack.json", "utf8"));
const g = rec.guide!;
const WALK = "Walked by hand on 6 Dec 2026; see walks/slack/walk-log.md in the repo.";
const S2 = rec.sources.find((s) => s.url === "https://docs.slack.dev/app-management/distribution")!.id;

const tested = (id: string, text: string): Claim => ({ id, text, label: "tested", sourceId: null, quote: null, note: WALK });
const add: Claim[] = [
  tested("t1", "Creating the app, adding scopes, installing to your own workspace and getting tokens took a few minutes, with no review or waiting."),
  tested("t2", "The Create new app dialog offers From a template (AI agent, Starter app), From scratch (Paste a manifest, Pick features) and With a coding agent. Older 'From scratch / From an app manifest' instructions are out of date."),
  tested("t3", "Activate Public Distribution worked instantly: three checklist items turned green once a redirect URL was saved, and the fourth ('Remove Hard Coded Information') is a self-attested checkbox. No review."),
  tested("t4", "Slack showed no warning when adding scopes that read conversations (channels:history, search:read); any limits on these are not shown in the UI."),
  tested("t5", "Slack's own scope description says channels:history reads public channels the app 'has been added to', so a bot token only sees channels it was invited to."),
  tested("t6", "Basic Information shows the Verification Token unmasked; a screenshot or copy of that page leaks it. Composio only needs the Client ID and Client Secret."),
  tested("t7", "Under OAuth & Permissions, 'Restrict API Token Usage' can limit tokens to listed IP ranges; if set, calls from Composio's servers would be rejected."),
  tested("t8", "A redirect URL must be added before the Add to Slack button, shareable install URL, public distribution or token rotation can be used."),
  tested("t9", "The consent screen shows plain-language groups ('Content and info about channels & conversations', 'Perform actions in channels & conversations'), not scope names."),
  {
    id: "s1",
    text: "Slack says apps for commercial distribution should be listed in the Slack Marketplace, and unlisted apps are not reviewed.",
    label: "sourced",
    sourceId: S2,
    quote: "apps intended for commercial distribution should be submitted and approved for listing in the Slack Marketplace",
    note: null,
  },
  {
    id: "s2",
    text: "Some workspaces only allow apps that are listed in the Slack Marketplace.",
    label: "sourced",
    sourceId: S2,
    quote: "Other workspaces may only allow the installation of apps officially listed in the Slack Marketplace",
    note: null,
  },
];
g.claims = [...add, ...g.claims];

g.verdict = {
  difficulty: "medium",
  oneLiner:
    "Working in your own workspace and installable by any other workspace within about 10 minutes, with no review. A commercial agent product will likely need a Slack Marketplace listing, which is reviewed (up to 10 weeks for a new app).",
  topBlocker:
    "Workspaces that only allow Marketplace-listed apps, plus Slack's expectation that commercial apps are listed. Pilots and design partners work fine without it.",
  claimIds: ["t1", "t3", "s1", "s2", "c1"],
};

g.testStage.yourWork = "about 10 minutes";
g.testStage.waiting = "none";
g.testStage.steps = [
  {
    title: "Create the app",
    detail:
      "api.slack.com/apps → Create new app. You'll see three routes: From a template, From scratch (Paste a manifest / Pick features), With a coding agent. Pick features walks you through scopes, then events. Paste a manifest lets an agent write the whole config (scopes + redirect URL) for you.",
    who: "agent",
    link: "https://api.slack.com/apps",
    claimIds: ["t2"],
  },
  {
    title: "Choose bot or user scopes",
    detail:
      "Bot scopes: the app acts as its own bot user and only sees channels it's invited to. User scopes: the app acts as the person who clicked Allow (needed for e.g. search:read). Request only what your agent uses; one that only posts may need just chat:write. Skip events unless your agent must react to Slack activity; adding events silently adds scopes.",
    who: "agent",
    link: null,
    claimIds: ["t5", "t4", "c7"],
  },
  {
    title: "Install to your workspace and click Allow",
    detail:
      "'Create and install' goes straight to the consent screen. You pick the workspace and click Allow. Bot and user tokens are issued immediately.",
    who: "you",
    link: null,
    claimIds: ["t1", "t9"],
  },
  {
    title: "Add Composio's redirect URL",
    detail:
      "OAuth & Permissions → Redirect URLs → Add New Redirect URL → paste the oauth_redirect_uri from your Composio auth config (Composio's Slack docs give https://backend.composio.dev/api/v1/auth-apps/add) → Add → Save URLs. It must match exactly.",
    who: "agent",
    link: null,
    claimIds: ["c10", "t8"],
  },
  {
    title: "Copy Client ID and Client Secret into Composio",
    detail:
      "Basic Information → App Credentials. Only the Client ID and Client Secret go into Composio's auth config ('Your Own Credentials'). Don't screenshot this page: the Verification Token is shown unmasked. Leave 'Restrict API Token Usage' empty unless you add Composio's IP ranges.",
    who: "you",
    link: null,
    claimIds: ["t6", "t7"],
  },
];
g.testStage.requirements = ["A Slack workspace where you can install apps (a free one works)"];

g.goLive.yourWork = "about 2 minutes unlisted; hours to days of prep for a Marketplace listing";
g.goLive.waiting = "none unlisted; Marketplace review up to 10 weeks for a new app";
g.goLive.steps = [
  {
    title: "Activate public distribution (unlisted)",
    detail:
      "Manage Distribution → complete the 4-item checklist (3 turn green automatically once a redirect URL is saved; tick 'I've reviewed and removed any hard-coded information') → Activate Public Distribution. Any workspace can now install the app. No review. Users see a 'not in the Slack Marketplace' warning when installing.",
    who: "you",
    link: null,
    claimIds: ["t3", "c13", "c17"],
  },
  {
    title: "Check your customers' workspaces allow unlisted apps",
    detail:
      "Some workspaces only allow Marketplace apps or require admin approval. Ask design partners' admins before a pilot.",
    who: "you",
    link: null,
    claimIds: ["s2"],
  },
  {
    title: "Optional for pilots, expected for commercial apps: Slack Marketplace listing",
    detail:
      "Submit to Slack Marketplace → Prepare & Submit has 5 parts: Your App Listing, Review scopes, Security and compliance, Testing information, Automated checks. Slack runs automated tests first, then reviews. Community reports also mention minimum active-workspace thresholds before you can submit (not verified against Slack's docs).",
    who: "you",
    link: null,
    claimIds: ["s1", "c14", "c15", "c1", "c2", "c3"],
  },
];
g.goLive.requirements = [
  "A saved redirect URL and HTTPS endpoints (for public distribution)",
  "For a Marketplace listing: listing copy, scope justifications, security/compliance answers, test instructions for reviewers, privacy policy (from the submission checklist)",
];

g.roundTrip = [
  "Start a Slack connection from Composio and confirm the consent screen shows your app's name and the expected permission groups.",
  "Click Allow and confirm you land back on your app's page, not an error (redirect URL mismatch shows up here).",
  "Invite the bot to a test channel (bot scopes only see channels they're added to).",
  "Make one real call through Composio, e.g. post a message with chat:write, and check it appears in Slack.",
];

rec.origin = "library";
rec.verify = { ...rec.verify!, checked: rec.verify!.checked + 2, confirmed: rec.verify!.confirmed + 2 };
await fs.writeFile("data/library/slack.json", JSON.stringify(rec, null, 2));
console.log("slack library guide written:", g.claims.length, "claims");
