import type { Probe } from "./schema";
import { UA, htmlToText } from "./web";

// Browser-free portal check: does the developer portal load, does it bounce to a login,
// and does the public page mention the gates developers trip over?
const SIGNALS: [string, RegExp][] = [
  ["partner program", /partner (program|programme|application)/i],
  ["application / approval required", /\b(apply for access|request access|application (form|review)|approval (is )?required)\b/i],
  ["app review", /\bapp review\b/i],
  ["business verification", /business verification|verify your business/i],
  ["security assessment", /security (assessment|review)|\bcasa\b/i],
  ["paid plan required", /(paid|enterprise|premium) (plan|tier|account)s? (is |are )?required/i],
  ["marketplace / app directory listing", /marketplace|app directory|app store listing/i],
  ["privacy policy required", /privacy policy/i],
];

export async function probePortal(url: string): Promise<Probe> {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(12_000), headers: { "User-Agent": UA } });
    const finalUrl = res.url || url;
    const text = htmlToText(await res.text()).slice(0, 200_000);
    const loginWall =
      /(login|signin|sign-in|sign_in|auth|accounts\.)/i.test(new URL(finalUrl).pathname + new URL(finalUrl).hostname) &&
      finalUrl !== url;
    return {
      url,
      ok: res.ok,
      status: res.status,
      finalUrl,
      loginWall,
      signals: SIGNALS.filter(([, re]) => re.test(text)).map(([name]) => name),
    };
  } catch {
    return { url, ok: false, status: null, finalUrl: null, loginWall: false, signals: [] };
  }
}
