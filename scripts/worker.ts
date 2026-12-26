import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/lib/db/schema";
import { runDailyJobs } from "./daily-jobs";

/** Kunlik işlarni serverda işga tuşiradi: öz ulanişini oçadi, bir marta işlaydi va çiqadi. */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 1 });
  try {
    await runDailyJobs(drizzle(client, { schema }));
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
