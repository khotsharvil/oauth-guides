// Hand corrections to the agent's GitHub draft, from the 6 Dec 2026 walk (walks/github/walk-log.md)
// and GitHub's official docs. Each change is listed in walks/verification-log.md.
import { promises as fs } from "fs";
import type { Claim, GuideRecord } from "../src/lib/schema";

const rec: GuideRecord = JSON.parse(await fs.readFile("data/library/drafts/github.json", "utf8"));
const g = rec.guide!;
const WALK = "Walked by hand on 6 Dec 2026; see walks/github/walk-log.md in the repo.";
const now = new Date().toISOString();

// The agent cited another AI-generated guide site as "community" evidence. Circular sourcing: drop its support.
const AI_SITE = rec.sources.find((s) => s.url.includes("ai-agent-to-setup-integration.vercel.app"))?.id;
g.claims = g.claims.map((c) =>
  c.sourceId === AI_SITE
    ? { ...c, label: "uncertain" as const, note: "Hand check: the only source was another AI-generated guide site, so this is not evidence." }
    : c,
);

const ORG = "S11";
rec.sources.push({
  id: ORG,
  url: "https://docs.github.com/en/organizations/managing-oauth-access-to-your-organizations-data/about-oauth-app-access-restrictions",
  title: "GitHub Docs: About OAuth app access restrictions",
  kind: "official",
  fetchedAt: now,
});
const S1 = rec.sources.find((s) => s.url === "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app")!.id;

const tested = (id: string, text: string): Claim => ({ id, text, label: "tested", sourceId: null, quote: null, note: WALK });
g.claims = [
  tested("t1", "From Developer settings to a Client ID took about 3 minutes: a short form, no review, no waiting."),
  tested("t2", "The form's redirect field is now labelled 'Redirect URIs' (up to 10), with an 'Allow wildcard matching' checkbox. GitHub's own docs and Composio's GitHub docs still call it 'Authorization callback URL'."),
  tested("t3", "After registering, there is no client secret until you click to generate one; the Client ID is shown straight away."),
  tested("t4", "The registration form has an 'Expire user access tokens' checkbox, which issues a refresh_token."),
  tested("t5", "The new app page offers an optional GitHub Marketplace listing; users can authorize the app without it."),
  {
    id: "s1",
    text: "When an organization has OAuth app access restrictions on, members can't authorize OAuth apps to its resources without owner approval.",
    label: "sourced",
    sourceId: ORG,
    quote: "When OAuth app access restrictions are enabled, organization members and outside collaborators cannot authorize OAuth app access to organization resources.",
    note: null,
  },
  {
    id: "s2",
    text: "New organizations have OAuth app access restrictions on by default.",
    label: "sourced",
    sourceId: ORG,
    quote: "When you create a new organization, OAuth app access restrictions are enabled by default.",
    note: null,
  },
  {
    id: "s3",
    text: "From 5 January 2027, newly registered OAuth apps on GitHub.com will only support expiring user access tokens.",
    label: "sourced",
    sourceId: S1,
    quote: "Starting January 5, 2027, newly registered GitHub Apps and OAuth apps on GitHub.com will only support expiring user access tokens.",
    note: null,
  },
  ...g.claims,
];

g.verdict = {
  difficulty: "easy",
  oneLiner:
    "About 3 minutes to a working OAuth app, with no review, and any GitHub user can authorize it right away. The catch is on your users' side: organizations usually require an owner to approve your app before it can see company repos.",
  topBlocker:
    "Organization OAuth app access restrictions (on by default for new orgs): your user's org owner must approve the app before it can reach org repositories.",
  claimIds: ["t1", "s1", "s2"],
};

g.needOwnApp.text =
  "Composio offers a managed GitHub app, so you can start without registering anything. Register your own when you want your name on the consent screen, your own scopes and credential rotation, or production control. Composio also supports bring-your-own GitHub Apps, but users must install the GitHub App separately; Composio doesn't provide the install link yet.";

g.testStage.yourWork = "about 3 minutes";
g.testStage.waiting = "none";
g.testStage.steps = [
  {
    title: "Open the OAuth app form",
    detail: "Profile picture → Settings → Developer settings (bottom of the sidebar) → OAuth Apps → New OAuth App (or Register a new application if it's your first).",
    who: "you",
    link: "https://github.com/settings/applications/new",
    claimIds: ["t1"],
  },
  {
    title: "Fill in the 4 fields",
    detail:
      "Application name (shown on the consent screen), Homepage URL, optional description, and Redirect URIs = the oauth_redirect_uri from your Composio auth config (Composio's GitHub docs give https://backend.composio.dev/api/v1/auth-apps/add). Older docs, including GitHub's and Composio's, call this field 'Authorization callback URL'; it's the same thing. These fields are public: no secrets or internal URLs.",
    who: "agent",
    link: null,
    claimIds: ["t2", "c6", "c21"],
  },
  {
    title: "Leave the three checkboxes off",
    detail:
      "Allow wildcard matching: off (Composio's URL is fixed). Enable Device Flow: off (the browser flow doesn't need it). Expire user access tokens: see the note on 5 January 2027 below before deciding.",
    who: "agent",
    link: null,
    claimIds: ["t4", "s3"],
  },
  {
    title: "Register, then generate the client secret",
    detail:
      "Click Register application. The Client ID is shown at once, but there's no secret until you generate one. Copy it immediately and paste the Client ID + secret into Composio's GitHub auth config.",
    who: "you",
    link: null,
    claimIds: ["t3"],
  },
];
g.testStage.requirements = ["A GitHub account (personal, or an organization you administer)"];

g.goLive.yourWork = "none: the same app works for every GitHub user";
g.goLive.waiting = "none from GitHub; organization owner approval on your users' side";
g.goLive.steps = [
  {
    title: "Nothing to submit",
    detail: "There is no GitHub review for OAuth apps. Any user can click Authorize. A GitHub Marketplace listing is optional and only for discovery.",
    who: "agent",
    link: null,
    claimIds: ["t5"],
  },
  {
    title: "Tell users about organization approval",
    detail:
      "If a user's organization has OAuth app access restrictions (the default for new orgs), your app can't see its repos until an owner approves it. Add a line to your connect screen: 'Using a company GitHub org? Ask an owner to approve this app.'",
    who: "you",
    link: "https://docs.github.com/en/organizations/managing-oauth-access-to-your-organizations-data/about-oauth-app-access-restrictions",
    claimIds: ["s1", "s2"],
  },
  {
    title: "Plan for expiring tokens",
    detail:
      "From 5 January 2027, newly registered OAuth apps will only support expiring user access tokens, so your integration must handle refresh tokens. Check that your Composio GitHub auth config handles refresh before relying on it (not verified here).",
    who: "agent",
    link: null,
    claimIds: ["s3"],
  },
];
g.goLive.requirements = [];

g.whenItBreaks = g.whenItBreaks.filter((w) => !/after 8 hours/i.test(w.symptom));
g.whenItBreaks.push({
  symptom: "User connected, but your agent can't see their company repositories",
  meaning: "The organization restricts OAuth app access and an owner hasn't approved your app.",
  fix: "The user requests approval (or an owner approves it under the org's third-party access settings), then reconnects.",
  claimIds: ["s1"],
});

g.roundTrip = [
  "Start a GitHub connection from Composio; the consent screen should show your app's name and the scopes you asked for.",
  "Click Authorize; you should land back on your app, not an error (a redirect URI mismatch shows up here).",
  "Make one real call, e.g. get the authenticated user.",
  "If your users work in organizations, test with an org that has access restrictions on, and confirm what happens before and after owner approval.",
];

g.labelConflicts = [
  {
    thing: "Redirect field on the OAuth app form",
    variants: ["Redirect URIs (live form, walked 6 Dec 2026)", "Authorization callback URL (GitHub docs and Composio docs)"],
    sourceIds: [S1, "S9"],
  },
];

rec.origin = "library";
await fs.writeFile("data/library/github.json", JSON.stringify(rec, null, 2));
console.log("github library guide written:", g.claims.length, "claims");
