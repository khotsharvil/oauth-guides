// Hand corrections to the agent's WhatsApp draft. The agent found no official Meta pages (docs moved to
// developers.facebook.com/documentation/business-messaging/...), so key facts were re-sourced by hand on 6 Dec 2026,
// plus the author's own experience moving from the test number to a real number.
import { promises as fs } from "fs";
import type { Claim, GuideRecord } from "../src/lib/schema";

const rec: GuideRecord = JSON.parse(await fs.readFile("data/library/drafts/whatsapp.json", "utf8"));
const g = rec.guide!;
const now = new Date().toISOString();
const PN = "S20";
const GS = "S21";
rec.sources.push(
  { id: PN, url: "https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers", title: "Meta: Business phone numbers", kind: "official", fetchedAt: now },
  { id: GS, url: "https://developers.facebook.com/docs/whatsapp/cloud-api/get-started", title: "Meta: Cloud API get started", kind: "official", fetchedAt: now },
);

const src = (id: string, text: string, sourceId: string, quote: string): Claim => ({ id, text, label: "sourced", sourceId, quote, note: null });
const author = (id: string, text: string): Claim => ({
  id,
  text,
  label: "tested",
  sourceId: null,
  quote: null,
  note: "Author's own experience building on the WhatsApp Cloud API (Unclinq, Oct 2026), not re-walked for this guide.",
});

g.claims = [
  src("s1", "Meta generates and registers a test business phone number for you during Get Started.", PN, "a test business phone number is generated and registered for you automatically"),
  src("s2", "The quickstart sends a first message with a temporary access token from the API Setup page.", GS, "Click Generate access token to generate a temporary access token to send a test message."),
  src("s3", "A number already used on WhatsApp can't be registered until that WhatsApp account is deleted.", PN, "Numbers already in use with WhatsApp cannot be registered unless they are deleted"),
  src("s4", "You must give a display name when registering a real number; Meta can approve or decline it.", PN, "You must provide display name information when registering a business phone number."),
  src("s5", "New business portfolios can register only two business phone numbers until the business is verified or reaches higher messaging limits.", PN, "New business portfolios are initially capped at two registered business phone numbers."),
  src("s6", "Real numbers are verified with a code sent by SMS or voice call.", PN, "Phone numbers must be verified using a code sent via an SMS/voice call."),
  author("t1", "Moving from Meta's test number to a real number was the hard part: the option to add or replace the number was hard to find in Meta's dashboard navigation."),
  author("t2", "The test number worked within minutes of creating the app; sending to real users needed the real-number steps first."),
  ...g.claims,
];

g.verdict = {
  difficulty: "medium",
  oneLiner:
    "Minutes to send test messages from Meta's auto-created test number. Going live means adding your own number (not active on WhatsApp), verifying it by SMS, getting a display name approved, and usually verifying your business. Expect the dashboard, not the API, to be what slows you down.",
  topBlocker:
    "Getting off the test number: a number that's free of WhatsApp, display-name approval, and business verification to lift the two-number cap and messaging limits.",
  claimIds: ["s1", "t1", "s3", "s4", "s5"],
};

g.needOwnApp.text =
  "Composio offers a managed option for WhatsApp, so you can try tools without your own Meta app. You still need your own WhatsApp Business Account and phone number to message real customers, so most production setups need their own Meta app and Business portfolio. Decide which Business portfolio owns the app before you create it: verification, admins and numbers all hang off it, and assets scattered across several portfolios are painful to untangle.";

g.testStage.yourWork = "15-30 minutes";
g.testStage.waiting = "none";
g.testStage.requirements = ["A Meta developer account", "A phone with WhatsApp to receive test messages"];
g.testStage.steps = [
  {
    title: "Create a Meta app with the WhatsApp use case",
    detail: "developers.facebook.com/apps → Create App → choose the WhatsApp use case and a Business portfolio (pick the one that should own everything long-term).",
    who: "you",
    link: "https://developers.facebook.com/apps",
    claimIds: [],
  },
  {
    title: "Send a test message from the test number",
    detail: "Use case → Connect on WhatsApp → Quickstart → Start using the API. On API Setup, generate a temporary access token, pick the auto-created test number as From, add your own phone as To, and send.",
    who: "you",
    link: null,
    claimIds: ["s1", "s2", "t2"],
  },
  {
    title: "Connect Composio",
    detail: "Register the redirect URI from your Composio auth config in the Meta app's login settings; it must match exactly.",
    who: "agent",
    link: null,
    claimIds: ["c5", "c20"],
  },
];

g.goLive.yourWork = "1-2 hours of setup, plus document gathering for business verification";
g.goLive.waiting = "minutes to verify the number by SMS; display-name review and business verification can take days (community reports 10-20 days for verification)";
g.goLive.requirements = [
  "A phone number you own that is not active on WhatsApp (or delete that WhatsApp account first)",
  "A display name that matches your business",
  "Business documents for business verification, matching your Business portfolio details exactly",
  "A permanent System User token for production (the quickstart token is temporary)",
];
g.goLive.steps = [
  {
    title: "Free up a real number",
    detail: "The number can't be in use on WhatsApp or the WhatsApp Business app. Delete that account first, or use a fresh number.",
    who: "you",
    link: null,
    claimIds: ["s3"],
  },
  {
    title: "Add the number and verify it",
    detail:
      "Add the phone number in WhatsApp Manager or on the API Setup page, then enter the SMS or voice code. The author found the add/replace-number option hard to locate; the API Setup page and WhatsApp Manager → Account tools → Phone numbers are the two places to look.",
    who: "you",
    link: "https://business.facebook.com/latest/whatsapp_manager/",
    claimIds: ["t1", "s6"],
  },
  {
    title: "Set a display name",
    detail: "Required when registering the number. Meta may approve it, allow it without review, or decline it.",
    who: "you",
    link: null,
    claimIds: ["s4"],
  },
  {
    title: "Verify your business",
    detail: "Lifts the two-number cap for new portfolios and higher messaging limits. Documents must match your portfolio details exactly.",
    who: "you",
    link: null,
    claimIds: ["s5", "c10"],
  },
  ...g.goLive.steps.filter((s) => /System User|Advanced Access|Template/i.test(s.title)),
];

rec.origin = "library";
await fs.writeFile("data/library/whatsapp.json", JSON.stringify(rec, null, 2));
console.log("whatsapp library guide written:", g.claims.length, "claims");
