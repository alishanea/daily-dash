import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { DB, AuditLog } from "./types";
import { buildSeed } from "./seed";

// Local JSON persistence for development/pilot demos.
// Production: replace with PostgreSQL (Supabase) + RLS per PRD §12 — all access goes through this module.

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const g = globalThis as unknown as { __ddDb?: DB; __ddLock?: Promise<unknown> };

function load(): DB {
  if (g.__ddDb) return g.__ddDb;
  if (fs.existsSync(DB_FILE)) {
    g.__ddDb = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as DB;
  } else {
    g.__ddDb = buildSeed();
    persist(g.__ddDb);
  }
  return g.__ddDb;
}

function persist(db: DB) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

export function read(): DB {
  return load();
}

/** Serialized read-modify-write transaction. Throwing aborts without persisting. */
export async function tx<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const prev = g.__ddLock ?? Promise.resolve();
  let release!: () => void;
  g.__ddLock = new Promise<void>((r) => (release = r));
  await prev.catch(() => {});
  try {
    const db = load();
    const snapshot = JSON.stringify(db);
    try {
      const out = await fn(db);
      persist(db);
      return out;
    } catch (e) {
      g.__ddDb = JSON.parse(snapshot) as DB; // rollback
      throw e;
    }
  } finally {
    release();
  }
}

export function resetDb() {
  g.__ddDb = buildSeed();
  persist(g.__ddDb);
}

export const nowIso = () => new Date().toISOString();
export const uid = (p: string) => `${p}_${crypto.randomBytes(6).toString("hex")}`;

export function audit(db: DB, actorId: string, action: string, entityType: string, entityId: string, metadata?: Record<string, unknown>) {
  const log: AuditLog = { id: uid("al"), actorId, action, entityType, entityId, timestamp: nowIso(), metadata };
  db.auditLogs.push(log);
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public data?: unknown) {
    super(message);
  }
}
