import { z } from "zod";

// Evidence label on every claim. The agent may only produce sourced / community / uncertain;
// "tested" is reserved for things a human actually walked (library walks).
export const Label = z.enum(["tested", "sourced", "community", "uncertain"]);
export type Label = z.infer<typeof Label>;

export const Claim = z.object({
  id: z.string().describe("Short id like c1, c2"),
  text: z.string().describe("The claim, one sentence, plain English"),
  label: Label,
  sourceId: z.string().nullable().describe("Id of the source (e.g. S3) that supports this claim, or null"),
  quote: z
    .string()
    .nullable()
    .describe("Exact, verbatim sentence fragment copied from that source that supports the claim (10-40 words), or null"),
  note: z.string().nullable().optional().describe("Why this claim is uncertain, or other caveat"),
});
export type Claim = z.infer<typeof Claim>;

export const Step = z.object({
  title: z.string().describe("Imperative, e.g. 'Create the app'"),
  detail: z.string().describe("Exact clicks/labels where known; say so when labels are from docs, not a walk"),
  who: z.enum(["agent", "you"]).describe("'agent' if a coding/browser agent could do it; 'you' if a human must (consent, legal, payment, identity, video)"),
  link: z.string().nullable().describe("Direct URL for this step, if known"),
  claimIds: z.array(z.string()),
});
export type Step = z.infer<typeof Step>;

export const Stage = z.object({
  yourWork: z.string().describe("Hands-on time, e.g. '10-15 minutes'"),
  waiting: z.string().describe("Time waiting on the provider, e.g. 'none' or '2-6 weeks (Google says several weeks)'"),
  steps: z.array(Step),
  requirements: z.array(z.string()).describe("Things you must have: company page, privacy policy URL, paid plan, verified business, demo video..."),
});

export const Guide = z.object({
  app: z.object({
    name: z.string(),
    website: z.string().nullable(),
    developerPortal: z.string().nullable(),
    authType: z.enum(["oauth2", "oauth1", "api_key_only", "oauth2_and_api_key", "unknown"]),
    interpretation: z.string().nullable().describe("If the name was ambiguous or misspelled, which product you picked and why"),
  }),
  verdict: z.object({
    difficulty: z.enum(["easy", "medium", "hard", "gated"]).describe("easy=minutes, no review; medium=review or extra paperwork, days; hard=security review/verification, weeks; gated=partner approval that may be refused"),
    oneLiner: z.string().describe("One sentence a developer can act on"),
    topBlocker: z.string(),
    claimIds: z.array(z.string()),
  }),
  needOwnApp: z.object({
    text: z.string().describe("When Composio's managed app is enough vs when you need your own OAuth app (branding, extra scopes, rate limits, production)"),
    claimIds: z.array(z.string()),
  }),
  permissions: z
    .array(
      z.object({
        agentDoes: z.string().describe("Plain use case, e.g. 'Read and send email'"),
        scopes: z.array(z.string()),
        impact: z.string().describe("How this choice changes difficulty/review"),
        claimIds: z.array(z.string()),
      }),
    )
    .describe("2-4 common agent use cases mapped to scopes and their effect on difficulty"),
  testStage: Stage.describe("Get it working: you + test users"),
  goLive: Stage.describe("Go live: real users / other orgs / marketplace"),
  whenItBreaks: z.array(
    z.object({ symptom: z.string(), meaning: z.string(), fix: z.string(), claimIds: z.array(z.string()) }),
  ),
  roundTrip: z.array(z.string()).describe("Ordered checks: Connect -> Allow -> correct page -> one real API call"),
  labelConflicts: z
    .array(
      z.object({
        thing: z.string().describe("What the UI element is, e.g. 'redirect URL field'"),
        variants: z.array(z.string()).describe("The different exact names sources use, each copied verbatim, e.g. ['Authorization callback URL', 'Redirect URIs']"),
        sourceIds: z.array(z.string()),
      }),
    )
    .default([])
    .describe("Places where sources name the same button/field/menu differently. Empty if they agree."),
  claims: z.array(Claim),
});
export type Guide = z.infer<typeof Guide>;

export const Source = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string(),
  kind: z.enum(["official", "composio", "community"]),
  fetchedAt: z.string(),
  text: z.string(),
});
export type Source = z.infer<typeof Source>;

export const Probe = z.object({
  url: z.string(),
  ok: z.boolean(),
  status: z.number().nullable(),
  finalUrl: z.string().nullable(),
  loginWall: z.boolean(),
  signals: z.array(z.string()),
});
export type Probe = z.infer<typeof Probe>;

export type VerifyResult = { checked: number; confirmed: number; downgraded: { id: string; reason: string }[] };

export type GuideRecord = {
  slug: string;
  input: string;
  status: "running" | "done" | "failed";
  origin: "library" | "live";
  events: { at: string; step: string; message: string }[];
  guide: Guide | null;
  sources: Omit<Source, "text">[];
  probe: Probe | null;
  verify: VerifyResult | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  stats?: { ms: number; searches: number; pages: number; modelCalls: number; usd?: number };
  writerModel?: string;
};
