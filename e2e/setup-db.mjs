// Builds an empty test database from the real migrations. The path is fixed on
// purpose: it must never come from DATABASE_URL, which points at live data.
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";

const dir = path.join(import.meta.dirname, ".tmp");
const migrations = path.join(import.meta.dirname, "../prisma/migrations");

rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const db = createClient({ url: `file:${path.join(dir, "test.db")}` });
const names = readdirSync(migrations, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

for (const name of names) {
  await db.executeMultiple(readFileSync(path.join(migrations, name, "migration.sql"), "utf8"));
}

// global-setup.ts looks for this value before any test is allowed to write.
await db.execute(
  "INSERT INTO Setting (id, key, value) VALUES ('e2e', 'businessName', 'E2E Test Database')"
);
db.close();
