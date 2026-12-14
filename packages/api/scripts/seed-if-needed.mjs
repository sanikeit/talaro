#!/usr/bin/env bun
/**
 * Runs demo marketplace seeding (and optional env-configured admin user creation)
 * sequentially before `medusa start` launches the HTTP server, keeping peak RAM
 * within a 512 MB container ceiling.
 *
 * Demo data is opt-in through `AUTO_SEED=true`. An administrator can be
 * bootstrapped independently with `SEED_ADMIN_EMAIL` and
 * `SEED_ADMIN_PASSWORD`, without adding demo marketplace data.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const apiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifactDir = path.join(apiDir, ".medusa/server");
const DEMO_SELLER_NAME = "Sole Society";

function mergeMaxOldSpace(existing = "", limitMb = 384) {
  if (/--max-old-space-size(=|\s)/.test(existing)) {
    return existing;
  }
  return existing
    ? `${existing} --max-old-space-size=${limitMb}`
    : `--max-old-space-size=${limitMb}`;
}

function resolveMedusaExecTarget() {
  const compiledSeed = path.join(artifactDir, "src/scripts/seed.js");
  if (fs.existsSync(compiledSeed)) {
    return { cwd: artifactDir, scriptPath: "./src/scripts/seed.js" };
  }
  return { cwd: apiDir, scriptPath: "./src/scripts/seed.ts" };
}

function resolveMedusaCwd() {
  const compiledConfig = path.join(artifactDir, "medusa-config.js");
  return fs.existsSync(compiledConfig) ? artifactDir : apiDir;
}

function runMedusa(args, cwd) {
  const localBin = path.join(apiDir, "node_modules/.bin/medusa");
  const cmd = fs.existsSync(localBin) ? localBin : "medusa";
  const result = spawnSync(cmd, args, {
    cwd,
    env: {
      ...process.env,
      NODE_OPTIONS: mergeMaxOldSpace(process.env.NODE_OPTIONS),
    },
    stdio: "inherit",
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`medusa ${args[0]} exited with status ${result.status}`);
  }
}

function isMissingRelationError(err) {
  const code = err && typeof err === "object" ? err.errno || err.code : "";
  const message = err instanceof Error ? err.message : String(err);
  return code === "42P01" || /does not exist/i.test(message);
}

async function inspectDatabaseState(databaseUrl, adminEmail) {
  const { SQL } = await import("bun");
  const sql = new SQL(databaseUrl);
  try {
    let tablesReady = true;
    let sellerSeeded = false;
    try {
      const rows = await sql`
        SELECT 1 FROM "seller" WHERE name = ${DEMO_SELLER_NAME} LIMIT 1
      `;
      sellerSeeded = rows.length > 0;
    } catch (err) {
      if (!isMissingRelationError(err)) {
        throw err;
      }
      tablesReady = false;
    }

    let adminExists = true;
    if (adminEmail) {
      try {
        const userRows = await sql`
          SELECT 1 FROM "user" WHERE email = ${adminEmail} LIMIT 1
        `;
        adminExists = userRows.length > 0;
      } catch (err) {
        if (!isMissingRelationError(err)) {
          throw err;
        }
        tablesReady = false;
        adminExists = false;
      }
    }

    return { tablesReady, sellerSeeded, adminExists };
  } finally {
    await sql.close();
  }
}

async function main() {
  const shouldSeedDemoData = process.env.AUTO_SEED === "true";
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim() || "";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "";
  const shouldCheckAdmin = Boolean(adminEmail && adminPassword);

  if (!shouldSeedDemoData && !shouldCheckAdmin) return;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.warn("[seed-if-needed] DATABASE_URL is not set; skipping.");
    return;
  }

  const state = await inspectDatabaseState(
    databaseUrl,
    shouldCheckAdmin ? adminEmail : ""
  );

  if (!state.tablesReady) {
    console.log("[seed-if-needed] Core tables missing; running db:migrate...");
    runMedusa(["db:migrate"], apiDir);
  }

  if (shouldSeedDemoData && !state.sellerSeeded) {
    const target = resolveMedusaExecTarget();
    console.log(
      `[seed-if-needed] Seeding demo marketplace data via ${target.scriptPath}...`
    );
    runMedusa(["exec", target.scriptPath], target.cwd);
  } else if (shouldSeedDemoData) {
    console.log("[seed-if-needed] Demo sellers already exist; skipping seed.");
  }

  if (shouldCheckAdmin && !state.adminExists) {
    console.log(`[seed-if-needed] Creating admin user for ${adminEmail}...`);
    runMedusa(
      ["user", "-e", adminEmail, "-p", adminPassword],
      resolveMedusaCwd()
    );
  }
}

main().catch((err) => {
  console.error("[seed-if-needed] Failed:", err);
  process.exit(1);
});
