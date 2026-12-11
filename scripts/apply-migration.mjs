import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const sqlFile = process.argv[2];
if (!sqlFile) {
  console.error("Usage: node scripts/apply-migration.mjs <path-to-sql>");
  process.exit(1);
}

const envPath = path.resolve(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  console.error(".env.local not found");
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, "utf8");
const directMatches = [...envContent.matchAll(/^DIRECT_URL=(.+)$/gm)];
const dbMatches = [...envContent.matchAll(/^DATABASE_URL=(.+)$/gm)];
const rawDbUrl =
  directMatches.at(-1)?.[1] ?? dbMatches.at(-1)?.[1] ?? null;
if (!rawDbUrl) {
  console.error("DIRECT_URL / DATABASE_URL not found in .env.local");
  process.exit(1);
}

function buildPgConfig(rawUrl) {
  const cleaned = rawUrl.trim().replace(/^['"]|['"]$/g, "");
  const withoutProto = cleaned.replace(/^postgres(ql)?:\/\//i, "");
  const atIdx = withoutProto.lastIndexOf("@");
  if (atIdx === -1) {
    return { connectionString: cleaned, ssl: { rejectUnauthorized: false } };
  }
  const authPart = withoutProto.slice(0, atIdx);
  const hostPart = withoutProto.slice(atIdx + 1);
  const colonIdx = authPart.indexOf(":");
  const user = decodeURIComponent(authPart.slice(0, colonIdx));
  const rawPassword = authPart.slice(colonIdx + 1);
  let password = rawPassword;
  try {
    password = decodeURIComponent(rawPassword);
  } catch {
    password = rawPassword;
  }

  const slashIdx = hostPart.indexOf("/");
  const hostPort = slashIdx === -1 ? hostPart : hostPart.slice(0, slashIdx);
  const dbAndQuery = slashIdx === -1 ? "postgres" : hostPart.slice(slashIdx + 1);
  const database = dbAndQuery.split("?")[0] || "postgres";
  const [host, portStr] = hostPort.split(":");

  return {
    host,
    port: Number(portStr) || 5432,
    user,
    password,
    database,
    ssl: { rejectUnauthorized: false },
  };
}

const sql = fs.readFileSync(path.resolve(process.cwd(), sqlFile), "utf8");
const pgConfig = buildPgConfig(rawDbUrl);
console.log(`Connecting to ${pgConfig.host}:${pgConfig.port} as ${pgConfig.user}...`);
const client = new pg.Client(pgConfig);

try {
  await client.connect();
  await client.query(sql);
  console.log(`Applied migration: ${sqlFile}`);
} catch (err) {
  console.error("Migration error:", err);
  process.exitCode = 1;
} finally {
  await client.end();
}
