import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Next.js loads .env.local automatically, but the Prisma CLI (run outside
// `next dev`) needs it loaded explicitly — see spec section 3 for why real
// secrets live in .env.local (gitignored) rather than .env.
config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
