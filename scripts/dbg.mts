import { extract } from "../src/lib/web";
const m = await extract(["https://developer.calendly.com/creating-an-oauth-app"]);
const t = [...m.values()][0] ?? "";
for (const k of ["Environment type", "Sandbox"]) { const i = t.indexOf(k); console.log(k, i, JSON.stringify(t.slice(Math.max(0,i-200), i+120))); }
