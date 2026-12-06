# Verification log

Library guides are drafted by the same agent the live site uses, then checked by hand against our own walks and the official docs. This log records what the agent got right, what we corrected, and what we couldn't verify. It's a sample of how the agent fails, which is what matters for scaling this to 100+ apps.

## Slack (6 Dec 2026, walked by hand)

| # | Agent's draft said | What we found | Evidence | Change |
|---|---|---|---|---|
| 1 | Difficulty **Hard**: going live means Marketplace review, 2–10 weeks | Public (unlisted) distribution worked **instantly, with no review**. But Slack's docs say commercial apps *should* be Marketplace-listed, and some workspaces only allow listed apps | Walk step 11; docs.slack.dev/app-management/distribution | Verdict → **Medium**, with go-live split into unlisted (instant) and Marketplace listing (reviewed) |
| 2 | (first draft) read **0 official pages** | Slack moved its docs to `docs.slack.dev`; the agent's official-domain filter only trusted `slack.com` | Agent run log | **Agent fix:** also trust hosts whose name contains the brand (e.g. `docs.slack.dev`); added a search for distribution/production docs |
| 3 | "Create New App → From scratch" | Dialog now offers From a template / From scratch (Paste a manifest, Pick features) / With a coding agent | Walk step 2 | Step rewritten; tagged **Agent can do** (manifest or coding-agent route) |
| 4 | "Copy the Client ID, Client Secret, and Verification Token" | Composio needs only Client ID + Secret; the Verification Token is shown unmasked and leaks in screenshots | Walk step 12 | Step corrected, gotcha added |
| 5 | All setup steps tagged "you" | Scopes and redirect URLs can be set via a manifest an agent writes; only Allow (consent) and the hard-coded-info attestation need a human | Walk steps 2, 5, 11 | Re-tagged |
| 6 | Round-trip test was 4 bare words | n/a | n/a | Rewritten as 4 concrete checks, including inviting the bot to a channel |
| 7 | Marketplace "requires 10+ active workspaces" in the requirements list, with no claim attached | From community blogs only; not found in the Slack page we read | Sources S4–S6 | Kept as "community reports, not verified" |

**Added from the walk (labelled Tested):** bot tokens only see channels they're invited to; no warning when adding conversation-reading scopes; the IP allowlist breaks calls from Composio; the consent screen shows plain-language groups, not scope names; a redirect URL is required before distribution or token rotation.

**Couldn't verify:** whether non-Marketplace apps get lower rate limits on reading message history. Composio's docs mention lower limits for its *legacy managed* app only.

## GitHub (6 Dec 2026, walked by hand)

| # | Agent's draft said | What we found | Evidence | Change |
|---|---|---|---|---|
| 1 | 9 claims backed by "community" source `ai-agent-to-setup-integration.vercel.app` | That site is another AI-generated guide, so citing it is circular. One of its claims ("token expiration is enabled by default") isn't what the form showed | Draft sources; walk step 2 | All 9 downgraded to Uncertain. **Agent fix:** demo-hosting domains (vercel.app, netlify.app, github.io, pages.dev) are no longer used as community sources |
| 2 | (first draft) Two random GitHub **issues** counted as official docs | They're on github.com but written by users | Draft sources | **Agent fix:** issues, discussions and forum pages are never "official" |
| 3 | "Enter the Authorization callback URL" | The live form says **Redirect URIs** (up to 10) plus a wildcard checkbox. GitHub's docs and Composio's GitHub docs both still say "Authorization callback URL" | Walk step 2; docs.github.com; docs.composio.dev/toolkits/github.md | Step uses the live label and explains the old one |
| 4 | Org approval backed only by the AI site | Confirmed in GitHub's docs; restrictions are **on by default for new orgs** | docs.github.com: about OAuth app access restrictions | Re-sourced to the official page; became the top blocker |
| 5 | Not mentioned | GitHub's docs: from **5 Jan 2027**, new OAuth apps only support expiring user tokens | docs.github.com: creating an OAuth app | Added to go-live as "plan for refresh tokens" |
| 6 | "10–15 minutes" | About 3 minutes | Walk | Corrected |
| 7 | Go-live requirement "Privacy policy URL" | The form has no privacy policy field; there's no go-live step at all | Walk | Removed |

**Couldn't verify:** whether Composio's GitHub auth config handles refresh tokens if "Expire user access tokens" is on.
