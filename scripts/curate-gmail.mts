// Hand corrections to the agent's Gmail draft: verdict split by permission, plus Google's testing limits.
// Quotes were pulled from the official pages with scripts/quotes.mts on 6 Dec 2026.
import { promises as fs } from "fs";
import type { Claim, GuideRecord } from "../src/lib/schema";

const rec: GuideRecord = JSON.parse(await fs.readFile("data/library/drafts/gmail.json", "utf8"));
const g = rec.guide!;
const now = new Date().toISOString();
const addSource = (id: string, url: string, title: string) => rec.sources.push({ id, url, title, kind: "official", fetchedAt: now });
addSource("S8", "https://developers.google.com/identity/protocols/oauth2", "Google: Using OAuth 2.0 to access Google APIs");
addSource("S9", "https://support.google.com/cloud/answer/15549945", "Google Cloud Help: Manage app audience");
addSource("S10", "https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification", "Google: Sensitive scope verification");
addSource("S11", "https://developers.google.com/workspace/gmail/api/auth/scopes", "Gmail API: Choose scopes");

const src = (id: string, text: string, sourceId: string, quote: string, note: string | null = null): Claim => ({ id, text, label: "sourced", sourceId, quote, note });
g.claims = [
  src("s1", "In Testing, an app is limited to 100 test users listed on the consent screen.", "S9", "Projects configured with a publishing status of Testing are limited to up to 100 test users listed in the OAuth consent screen."),
  src("s2", "In Testing, refresh tokens expire after 7 days unless you only ask for name, email and profile, so connections silently break each week.", "S8", 'is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile'),
  src("s3", "Sensitive scopes need Google's review before users can grant them, and Workspace admins can restrict them.", "S10", "Sensitive scopes require review by Google before a Google Account can grant access and might be restricted by Google Workspace organization administrators."),
  src("s4", "gmail.send ('Send email on your behalf') is listed with the sensitive scopes; gmail.readonly and https://mail.google.com/ are restricted.", "S11", "Send email on your behalf.", "gmail.send appears in Google's table above the 'Restricted scopes' heading; gmail.readonly's restricted status is also stated in Composio's Gmail docs (c7)."),
  src("s5", "Brand verification comes first and typically takes 2-3 business days.", "S2", "all apps must complete the brand verification step first, which typically takes 2-3 business days"),
  src(
    "s6",
    "Restricted scopes need a yearly third-party security assessment when data is accessed from or through a server, which is how Composio runs Gmail tools.",
    "S2",
    "Apps accessing restricted data from or through a third-party server must undergo an annual security assessment by a Google-approved third party.",
    "The 'how Composio runs tools' part is our inference: Composio calls Gmail from its servers.",
  ),
  src("s7", "The assessment must be repeated at least every 12 months to keep restricted scopes.", "S2", "complete a security assessment at least every 12 months after your assessor's Letter of Assessment (LOA) approval date"),
  ...g.claims,
];

g.verdict = {
  difficulty: "hard",
  oneLiner:
    "Minutes to test with up to 100 hand-added users. Going public depends on what your agent does: sending only (gmail.send) is a sensitive scope and needs Google's review; reading mail is restricted and needs a paid third-party security assessment every year, often weeks.",
  topBlocker:
    "Restricted scopes (gmail.readonly, full mail access): verification plus an annual security assessment. Ask for gmail.send alone if your agent only sends.",
  claimIds: ["s1", "s4", "s3", "s6", "c3"],
};

g.permissions = [
  { agentDoes: "Sign the user in (name, email)", scopes: ["openid", "userinfo.email", "userinfo.profile"], impact: "Non-sensitive. No review for these, and Testing refresh tokens don't expire after 7 days.", claimIds: ["s2"] },
  { agentDoes: "Send email on the user's behalf", scopes: ["gmail.send"], impact: "Sensitive: Google reviews it before public users can grant it, but no security assessment.", claimIds: ["s4", "s3"] },
  { agentDoes: "Read or triage the inbox", scopes: ["gmail.readonly"], impact: "Restricted: verification plus a yearly third-party security assessment. Often weeks.", claimIds: ["s4", "s6", "s7", "c3"] },
  { agentDoes: "Full mailbox control (read, send, delete)", scopes: ["https://mail.google.com/"], impact: "Restricted, and the broadest scope; Google asks for the narrowest scope that works.", claimIds: ["c11", "s6"] },
];

g.testStage.yourWork = "15-20 minutes";
g.testStage.waiting = "none";
g.testStage.requirements = ["A Google Cloud project", "The Gmail address of every tester (up to 100)"];
const testing = g.testStage.steps.find((s) => /test users/i.test(s.detail));
if (testing) {
  testing.detail += " Testing caps you at 100 test users, and their refresh tokens expire every 7 days, so test connections need re-authorising weekly.";
  testing.claimIds.push("s1", "s2");
}

g.goLive.yourWork = "a few hours of paperwork (privacy policy, scope justifications, demo video)";
g.goLive.waiting = "2-3 business days for branding; sensitive-scope review on top; restricted scopes often several weeks including the security assessment";
g.goLive.requirements = [
  "Verified brand: app name, logo, homepage and privacy policy on a domain you own",
  "A demo video showing how each scope is used",
  "For restricted scopes: a paid assessment by a Google-approved assessor, renewed every 12 months",
];

g.whenItBreaks.push({
  symptom: "Test connections stop working after about a week",
  meaning: "Apps in Testing get refresh tokens that expire after 7 days (unless they only ask for basic profile scopes).",
  fix: "Reconnect while testing; the limit goes away once the app is published to production.",
  claimIds: ["s2"],
});

rec.origin = "library";
await fs.writeFile("data/library/gmail.json", JSON.stringify(rec, null, 2));
console.log("gmail library guide written:", g.claims.length, "claims");
