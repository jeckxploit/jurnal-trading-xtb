import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Baca env dari process.env dulu, lalu fallback ke file .env lokal. */
function envValue(key) {
  if (process.env[key]) return process.env[key];
  try {
    const content = readFileSync(path.join(root, ".env"), "utf8");
    const match = content.match(new RegExp(`^\\s*${key}\\s*=\\s*["']?([^"'\\r\\n]+)`, "m"));
    return match?.[1]?.trim() ?? "";
  } catch {
    return "";
  }
}

function resolveProvider() {
  const explicit = envValue("DATABASE_PROVIDER").toLowerCase();
  if (explicit === "postgresql" || explicit === "postgres") return "postgresql";
  if (explicit === "sqlite") return "sqlite";

  const url = envValue("DATABASE_URL").toLowerCase();
  return /^postgres(?:ql)?:\/\//.test(url) ? "postgresql" : "sqlite";
}

const provider = resolveProvider();
const schema =
  provider === "postgresql" ? "prisma/postgres/schema.prisma" : "prisma/schema.prisma";

console.log(`[prisma] generate — provider: ${provider} (${schema})`);

const command = process.platform === "win32" ? "npx.cmd" : "npx";
const result = spawnSync(command, ["prisma", "generate", "--schema", schema], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
});

process.exit(result.status ?? 1);
