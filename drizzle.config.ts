import "dotenv/config";
import type { Config } from "drizzle-kit";

// No fallback on purpose: a silent default could point drizzle-kit at some other
// project's local database. Set DATABASE_URL in .env (see .env.example).
const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env and set DATABASE_URL to the Ijro Platform database (e.g. postgresql://localhost:5432/ijro_platform)."
  );
}

export default {
  schema: ["./src/lib/db/schema.ts", "./src/lib/db/tables/*.ts"],
  out: "./drizzle/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url,
  },
  verbose: true,
  strict: true,
} satisfies Config;
