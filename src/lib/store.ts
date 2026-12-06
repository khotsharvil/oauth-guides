import { promises as fs } from "fs";
import path from "path";
import { Pool } from "pg";
import type { GuideRecord } from "./schema";

// Library guides are committed JSON files, so the library still works if the database or the agent is down.
// Live runs go to Postgres when DATABASE_URL is set, otherwise to a local folder (dev).
const LIBRARY_DIR = path.join(process.cwd(), "data", "library");
const LOCAL_DIR = path.join(process.cwd(), ".data", "runs");

let pool: Pool | null = null;
let ready: Promise<void> | null = null;

function db(): Pool | null {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
    ready = pool
      .query("create table if not exists runs (slug text primary key, record jsonb not null, updated_at timestamptz not null default now())")
      .then(() => undefined);
  }
  return pool;
}

export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export async function listLibrary(): Promise<GuideRecord[]> {
  try {
    const files = (await fs.readdir(LIBRARY_DIR)).filter((f) => f.endsWith(".json"));
    const recs = await Promise.all(files.map(async (f) => JSON.parse(await fs.readFile(path.join(LIBRARY_DIR, f), "utf8")) as GuideRecord));
    return recs.sort((a, b) => a.slug.localeCompare(b.slug));
  } catch {
    return [];
  }
}

export async function getLibrary(slug: string): Promise<GuideRecord | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(LIBRARY_DIR, `${slug}.json`), "utf8"));
  } catch {
    return null;
  }
}

// A run saves progress after every step; if nothing has moved for this long, the server
// restarted mid-run (e.g. a deploy) and the run will never finish on its own.
const STALE_MS = 7 * 60 * 1000;

export async function getRun(slug: string): Promise<GuideRecord | null> {
  let rec: GuideRecord | null = null;
  const p = db();
  if (p) {
    await ready;
    const r = await p.query("select record from runs where slug = $1", [slug]);
    rec = r.rows[0]?.record ?? null;
  } else {
    try {
      rec = JSON.parse(await fs.readFile(path.join(LOCAL_DIR, `${slug}.json`), "utf8"));
    } catch {
      rec = null;
    }
  }
  if (rec?.status === "running" && Date.now() - Date.parse(rec.updatedAt) > STALE_MS) {
    rec.status = "failed";
    rec.error = "This run was interrupted (the server restarted). Press Try again.";
  }
  return rec;
}

export async function saveRun(rec: GuideRecord): Promise<void> {
  rec.updatedAt = new Date().toISOString();
  const p = db();
  if (p) {
    await ready;
    await p.query(
      "insert into runs (slug, record, updated_at) values ($1, $2, now()) on conflict (slug) do update set record = excluded.record, updated_at = now()",
      [rec.slug, rec],
    );
    return;
  }
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_DIR, `${rec.slug}.json`), JSON.stringify(rec, null, 2));
}

export async function listRuns(limit = 30): Promise<GuideRecord[]> {
  const p = db();
  if (p) {
    await ready;
    const r = await p.query("select record from runs order by updated_at desc limit $1", [limit]);
    return r.rows.map((x) => x.record);
  }
  try {
    const files = (await fs.readdir(LOCAL_DIR)).filter((f) => f.endsWith(".json"));
    const recs = await Promise.all(files.map(async (f) => JSON.parse(await fs.readFile(path.join(LOCAL_DIR, f), "utf8")) as GuideRecord));
    return recs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, limit);
  } catch {
    return [];
  }
}
