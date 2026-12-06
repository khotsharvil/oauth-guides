# OAuth Setup Guides

**Live:** https://web-production-14e7b322.up.railway.app · **Built for:** Composio APM (Integrations) take-home · **By:** Sharvil Khot

Before an agent can act in someone's Gmail, Slack or LinkedIn, its developer needs an OAuth app the provider will approve. Some take five minutes. Some take weeks and a paid security audit. Some may never be approved. This tool tells you which, up front, for any app:

- **A library of 23 apps on one minutes-to-months chart:** 5 checked by hand (GitHub, Slack, Gmail, WhatsApp, LinkedIn, one per difficulty pattern) and 18 written by the live agent (Notion, HubSpot, Salesforce, Google Calendar, Dropbox, Asana, Discord, Airtable, Linear, Figma, Stripe, Zendesk, Trello, Mailchimp, Typeform, Jira, Zoom, Shopify), labelled as such.
- **A live agent:** type any app name or URL and it researches, writes and fact-checks a shareable guide in about a minute.

Every guide leads with the **verdict** (difficulty, your work vs. waiting on the provider, top blocker), splits **Get it working** from **Go live**, tags every step **Agent can do** or **You take over**, and labels every claim:

| Label | Meaning |
|---|---|
| **Tested** | A human did it (we walked Slack and GitHub by hand; WhatsApp from the author's own build) |
| **Sourced** | Backed by an exact quote that **code** found on the page it cites |
| **Community** | Forums, Reddit, blogs: real-world signal, not the provider's word |
| **Uncertain** | No checkable evidence, shown openly rather than hidden |

## The developer's problem

Three kinds of pain, from our own experience and the walks:

1. **No answer up front.** Docs are scattered, so you can't tell at the start whether this is a 5-minute job or a 6-week one. Difficulty depends on *what your agent does* more than on the provider: "send email" and "read email" are different universes at Google.
2. **Surprise requirements** discovered halfway: privacy policy, demo video, a company page, business verification, a paid security assessment, a number that must not be on WhatsApp.
3. **The test → production cliff.** Getting it working is easy; going live is where people get stuck. Even then, "the provider approved it" isn't "it works": redirect mismatches and landing on the wrong page after Allow are the usual round-trip failures.

And instructions go stale. During the GitHub walk, the live form said **"Redirect URIs"** while both GitHub's docs and Composio's GitHub docs still said "Authorization callback URL". The Slack "Create new app" dialog has three routes that most tutorials (and LLM memory) don't know about. That's why the library click-paths come from walking the real screens.

## How the live agent works

```
"Calendly" or a URL
  1 IDENTIFY     search (Tavily) → model picks the product, its official doc domains, auth type
                 typos and ambiguous names are resolved and said out loud on the guide
  2 RESEARCH     in parallel: 3 searches (policy, distribution, community) → extract up to 6 official
                 pages + 3 community threads + Composio's own page for that toolkit
  3 PROBE        plain HTTP fetch of the developer portal: login wall? mentions partner program,
                 app review, business verification, security assessment, paid plan?
  4 WRITE        model fills a fixed Zod schema; every claim must carry source id + verbatim quote
  5 VERIFY       code, not a model: is the quote on that page? was the page fetched? is every
                 number in the claim also in the quote? Failures → Uncertain, shown on the guide
  6 PUBLISH      saved to Postgres → /guide/<slug>, shareable while it's still running
```

Typical run with Claude Sonnet 5.5: **30-60s, ~$0.10, 19-25 claims, 95% of quotes confirmed**. The rehearsal below ran before Claude was added, on the free Gemini fallback.

## Key decisions

- **Verdict first, test vs. go-live split.** What a developer needs to decide in 30 seconds, then the detail.
- **Code verifies evidence.** A model can claim a quote exists; only a string check proves it. This catches misquotes but *not* true quotes from the wrong source, which is why source selection got most of the fixes (see the verification log).
- **Honest about labels.** Docs lag dashboards (GitHub's own docs and Composio's still say "Authorization callback URL"; the live form says "Redirect URIs"). An agent that reads docs can't see logged-in screens, so every step says whether its labels were **walked** or come **from docs**, and when sources name the same field differently the guide shows a **"check your screen"** warning (each name verified by code on a fetched page).
- **No browser agent in the live path.** Browserbase was planned and dropped: for an unknown app there's no account, sign-ups hit CAPTCHAs and SMS checks, and a 2-minute fragile step is the wrong thing to put in front of a reviewer. A cheap HTTP probe catches the gates instead, and human walks give the library its click-paths. Logged-in browser walks belong in an offline batch job (below).
- **Composio-aware.** The agent reads Composio's per-toolkit page (managed OAuth available? exact redirect URI?) and says when you don't need your own OAuth app at all.
- **Cheap, with a free safety net.** Claude Sonnet 5.5 writes the guide (about **$0.08-0.15 and 30-60s per guide**, measured on Trello and Shopify). If Claude is unavailable or out of credits, the agent falls back through free Gemini Flash models (slower, ~2 min, and they misquote more; the verifier catches it). Search is Tavily's free tier. Every guide shows which model wrote it, what it cost and how long it took.
- **Why not strict structured output for the guide?** The full guide schema is too large for Claude's constrained-decoding grammar (the API returns "compiled grammar is too large"). So the schema goes in the prompt, our own Zod check validates the JSON, and Claude gets one repair turn with the exact validation error. Small schemas (the identify step) still use strict structured output.
- **Runs on a server, not a serverless function.** Railway (Next.js + Postgres): a run keeps going if the tab closes; the page polls progress. Library guides are committed JSON, so they work even if the database or models are down.

## Verification log (sample QA)

Full log: [`walks/verification-log.md`](walks/verification-log.md). Walk notes: [`walks/slack`](walks/slack/walk-log.md), [`walks/github`](walks/github/walk-log.md). Agent drafts are kept in [`data/library/drafts`](data/library/drafts) next to the corrected guides, and the corrections are scripted in `scripts/curate-*.mts`, so every change is reviewable.

What hand-checking 5 apps found:

| App | Agent's draft | After checking | Biggest correction |
|---|---|---|---|
| GitHub | Easy | Easy | 9 claims cited **another AI-generated guide site**: circular, downgraded; agent now skips demo-hosting domains |
| Slack | **Hard** | **Medium** | Unlisted public distribution is instant with no review (walked); only a Marketplace listing is reviewed, though Slack expects commercial apps to list |
| Gmail | Hard | Hard | Split by scope (send = sensitive, read = restricted + annual assessment); added 100-test-user cap and 7-day token expiry in Testing |
| WhatsApp | Hard | **Medium** | Read 0 official pages (Meta moved its docs); testing takes minutes on Meta's test number; the real-number switch is the hard part |
| LinkedIn | Gated | Gated | A blog said *every* API needs partner approval; LinkedIn's docs list self-serve Open Permissions (sign-in, posting) |

**Pattern:** the agent's failures are mostly **source selection**, not writing: moved docs, user content on official domains, AI-generated pages, a blog overruling the provider. Each became an agent fix or a prompt rule.

## Rehearsal

14 apps the agent had never seen, run from a clean start on 6 Dec 2026 (raw rows: [`walks/rehearsal.json`](walks/rehearsal.json)):

| App | Verdict | Time | Official pages read | Quotes confirmed by code |
|---|---|---|---|---|
| Calendly | Easy | 60s | 4 | 20 / 21 |
| OpenAI | Gated (mostly API keys; OAuth is a limited trial) | 56s | 6 | 18 / 18 |
| "Hubspott" (typo → HubSpot, said on the guide) | Medium | 156s | 3 | 21 / 21 |
| cal.com (bare URL) | Medium | 52s | 6 | 17 / 20 |
| Pipedrive | Medium | 35s | 2 | 17 / 20 |
| Zoom (on the deployed site) | Medium | 61s | 6 | 20 / 21 |
| Notion | Easy | 115s | 6 | 18 / 19 |
| Dropbox | Medium | 117s | 6 | 21 / 22 |
| Spotify | Hard | 111s | 2 | 17 / 17 |
| Discord | Medium | 108s | 6 | 15 / 17 |
| Figma | Hard | 104s | 4 | 16 / 16 |
| Asana | Easy | 60s | 6 | 11 / 15 |
| Linear | Easy | 106s | 2 | 12 / 12 |
| Zoho Books | Medium | 111s | 3 | 15 / 20 |

- **14 / 14 produced a guide.** Typo, bare URL and an API-key-first provider were handled and said out loud.
- **Median time 105s.** About 1 minute on the best free model (Gemini 3.5 Flash); about 2 minutes once its 20-a-day quota is spent and the chain falls back to Gemini 2.5 Flash.
- **92% of quoted claims confirmed by code** (238 / 259). The other 21 were shown as Uncertain, not hidden.
- **Cost:** $0 (free tiers). About 4 Tavily searches + 2 model calls per guide.
- Six more apps (Xero, QuickBooks, Strava, Airtable, Salesforce, X) failed with network errors when the build machine's internet dropped; the agent now says "network error, try again" instead of a raw error.
- The rehearsal measures speed and evidence, not correctness. Correctness was checked by hand on the 5 library apps (verification log above), where 3 of 5 drafts needed a material fix.

## Limitations

- **Live guides are sourced, never tested.** Only the library has hand-walked click-paths; live step labels come from docs and say so.
- **Fallback quality.** When the free Gemini fallback writes a guide, it follows the "cheapest path first" rule less reliably: one fallback-written Jira guide treated an optional Marketplace listing as required review, the same mistake the agent made on Slack before the fix.
- **The verifier checks quotes, not truth.** A correct quote from a wrong or outdated page still passes.
- **Community timelines are anecdotal** and labelled that way.
- **Gmail, WhatsApp and LinkedIn library guides were sourced, not walked** (no verified Google Cloud, Meta business or LinkedIn company setup was available).
- Not built: auto-creating OAuth apps, drafting privacy policies or review videos, developer feedback ("this step was wrong"), MCP/JSON export for coding agents.

## Scaling this to 100+ apps (how I'd run it at Composio)

1. **Batch-generate** guides for the whole toolkit list nightly with the same agent; cache, and regenerate when a source page changes.
2. **Human QA on a sample:** every new app gets one hand check; then 10% weekly. Track the QA error rate by failure type (the log above is the first sample).
3. **Offline browser walks** with dedicated test accounts (Browserbase/Stagehand), not in the live path: they turn "Sourced" click-paths into "Tested" ones and catch label drift like GitHub's "Redirect URIs".
4. **Metrics:** apps covered, % of claims Sourced or Tested, verifier downgrade rate, QA error rate, guide age, and real approval times reported by developers.
5. **Feed findings back to docs:** the walks already found Composio's GitHub page using an outdated field name.

## Run it locally

```bash
git clone https://github.com/khotsharvil/oauth-guides && cd oauth-guides
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY, TAVILY_API_KEY (tavily.com) and GEMINI_API_KEY (aistudio.google.com, free fallback)
npm run dev                  # http://localhost:3000; without DATABASE_URL runs are saved to .data/
npx tsx --env-file=.env.local scripts/run.mts "Calendly"   # run the agent from the terminal
```

No credentials are in this repo; keys live only in the server's environment variables.
