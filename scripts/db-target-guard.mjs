#!/usr/bin/env node
/**
 * Guarda de alvo de banco para comandos que alteram schema/dados
 * (`prisma migrate`, `db push`, `migrate reset`, `seed`).
 *
 * Regra padrão: só permite host local. Para alvo remoto é preciso:
 *   ALLOW_REMOTE_DB=1 CONFIRM_DB_HOST=<host-exato> ...
 *
 * Isso evita repetir o incidente em que `prisma migrate dev` tentou resetar
 * o Neon de produção a partir da máquina de desenvolvimento.
 */
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local", quiet: true });
loadEnv({ quiet: true });

const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!raw) {
  console.error("[db-guard] DIRECT_URL/DATABASE_URL não definida. Abortando.");
  process.exit(1);
}

let parsed;
try {
  parsed = new URL(raw);
} catch {
  console.error("[db-guard] URL de banco inválida. Abortando.");
  process.exit(1);
}

const host = parsed.hostname.toLowerCase();
const database = parsed.pathname.replace(/^\//, "") || "(sem nome)";
const localHosts = new Set(["localhost", "127.0.0.1", "::1", "host.docker.internal"]);
const isLocal = localHosts.has(host);

if (!isLocal && process.env.ALLOW_REMOTE_DB !== "1") {
  console.error(
    [
      `[db-guard] BLOQUEADO: o alvo "${host}/${database}" não é local.`,
      "",
      "Comandos de schema/seed não podem apontar para um banco remoto por acidente.",
      "Para autorizar conscientemente um alvo remoto, use:",
      `  ALLOW_REMOTE_DB=1 CONFIRM_DB_HOST=${host} npm run db:...`,
      "",
      "Para desenvolvimento, suba um Postgres descartável e configure .env.local.",
    ].join("\n"),
  );
  process.exit(1);
}

if (!isLocal && process.env.CONFIRM_DB_HOST !== host) {
  console.error(
    `[db-guard] BLOQUEADO: confirme o host remoto com CONFIRM_DB_HOST=${host}.`,
  );
  process.exit(1);
}

console.log(`[db-guard] alvo autorizado: ${host}/${database}${isLocal ? " (local)" : " (REMOTO)"}`);
