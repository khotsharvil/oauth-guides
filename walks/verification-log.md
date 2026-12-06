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
