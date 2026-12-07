import { execSync } from "child_process";

function run(cmd, env = process.env) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: "inherit", env });
}

const dbUrl = process.env.DATABASE_URL || "";
const postgresUrl = process.env.POSTGRES_URL || "";
const isDirectPostgres =
  dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://");
const fallbackPostgres =
  !isDirectPostgres &&
  (postgresUrl.startsWith("postgres://") ||
    postgresUrl.startsWith("postgresql://"));

run("npx prisma generate");

if (isDirectPostgres || fallbackPostgres) {
  const dbEnv = fallbackPostgres
    ? { ...process.env, DATABASE_URL: postgresUrl }
    : process.env;

  console.log("\n[build] PostgreSQL detectado — sincronizando schema e seed...");
  run("npx prisma db push", dbEnv);
  run("npm run db:seed", dbEnv);
} else {
  console.log(
    "\n[build] Nenhuma DATABASE_URL PostgreSQL ativa detectada neste ambiente — pulando db:push/seed."
  );
}

run("npx next build");
