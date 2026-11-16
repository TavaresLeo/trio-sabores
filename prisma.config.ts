import { config as loadEnv } from "dotenv";
import { defineConfig, env } from "prisma/config";

// `.env.local` tem prioridade (banco descartável de desenvolvimento).
// `.env` preenche o restante. Variáveis já exportadas no shell vencem as duas.
loadEnv({ path: ".env.local", quiet: true });
loadEnv({ quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    url: env("DIRECT_URL"),
  },
});
