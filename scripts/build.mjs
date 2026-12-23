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

  // Detecta se o banco ainda está no schema legado (barbearia única) usando information_schema
  let isLegacySingleTenant = false;
  try {
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient({
      datasources: { db: { url: dbEnv.DATABASE_URL } },
    });
    try {
      const rows = await prisma.$queryRawUnsafe(
        `SELECT table_name::text AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('BarbershopConfig', 'Barbershop', 'Barber')`
      );
      const names = new Set((rows || []).map((r) => r.name));
      isLegacySingleTenant =
        names.has("BarbershopConfig") ||
        (names.has("Barber") && !names.has("Barbershop"));
    } finally {
      await prisma.$disconnect();
    }
  } catch (err) {
    console.warn("[build] Aviso ao verificar schema legado:", err?.message || err);
  }

  if (isLegacySingleTenant) {
    console.log(
      "\n[build] Schema legado (barbearia única) detectado — migrando banco para SaaS multi-tenant..."
    );
    run("npx prisma db push --force-reset --accept-data-loss", dbEnv);
  } else {
    run("npx prisma db push", dbEnv);
  }

  run("npm run db:seed", dbEnv);
} else {
  console.log(
    "\n[build] Nenhuma DATABASE_URL PostgreSQL ativa detectada neste ambiente — pulando db:push/seed."
  );
}

run("npx next build");
