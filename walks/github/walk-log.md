# GitHub OAuth app walk (by hand)

Walked by: Sharvil Khot · Date: 2026-12-06

## Log

1. **github.com → profile picture → Settings → Developer settings → OAuth Apps → New OAuth App (Tested).** Form title: "Register a new OAuth app".
2. **Form fields (Tested, Dec 2026):**
   - **Application name** ("Something users will recognize and trust.")
   - **Homepage URL** ("The full URL to your application homepage.")
   - **Application description** (optional, "displayed to all users of your application")
   - **Redirect URIs**: "You may add up to 10 redirect URIs." Most tutorials (and LLM memory) describe a single "Authorization callback URL" field, which is out of date.
   - **Allow wildcard matching** checkbox: "Wildcard matching allows tokens to be sent to all subdomains and additional paths of the redirect URI. Only enable this if you are sure you have control over all possible matches." → **Leave OFF for Composio**; the redirect URI is a fixed Composio URL.
   - **Enable Device Flow** checkbox: "Allow this OAuth App to authorize users via the device flow." Not needed for Composio's browser-based connect flow.
   - **Expire user access tokens** checkbox: "This will provide a refresh_token which can be used to request an updated access token when this access token expires." Decision point for the guide: off = long-lived tokens; on = Composio must handle refresh (Uncertain whether Composio's GitHub auth config expects refresh tokens; check before enabling).
   - Entered: name `Composio Guide Test`, homepage = our Railway URL, Redirect URI `https://backend.composio.dev/api/v1/auth-apps/add`.
   - **Finding:** Composio's own GitHub docs (docs.composio.dev/toolkits/github.md, fetched 6 Dec 2026) still call the field "**Authorization callback URL**". The live form now says "**Redirect URIs**" (up to 10). This is exactly the label drift that hand-walked click-paths catch. Composio's docs agree: "Leave **Enable Device Flow** off; the browser flow doesn't need it."
3. **Register application → app settings page (Tested).** Client ID is shown immediately. **No client secret exists yet**: section "Client secrets: You need a client secret to authenticate as the application to the API." The developer must click to generate one (and copy it then). Page also shows "0 users", an optional logo upload, and "You can list your application in the GitHub Marketplace so that other users can discover it." (optional, not required for users to authorize).
   - The post-registration settings page shows Redirect URIs, Allow wildcard matching and Enable Device Flow, but **no "Expire user access tokens" option** in what was pasted (Uncertain: may sit further down or be create-time only).
   - **Verdict (Tested):** about 3 minutes from Developer settings to a Client ID, no review, no waiting. Any GitHub user can authorize immediately.
   - **Human-only steps:** generating and copying the client secret (shown once); everything else is a 4-field form.
