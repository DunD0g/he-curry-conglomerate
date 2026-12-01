import "dotenv/config";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import {
  SEED_BALLOTS,
  SEED_BOOSTS,
  SEED_LORE,
  SEED_MEMBERS,
  SEED_RESTAURANTS,
  SEED_UPVOTES,
} from "./seed-data";

async function seed() {
  const connectionString =
    process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

  if (!connectionString) {
    console.error(
      "❌ DATABASE_URL is not set. Copy .env.example to .env and add your Neon Postgres connection string."
    );
    process.exit(1);
  }

  console.log("🌶️  Summoning The Curry Conglomerate seed script...");

  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes("localhost")
      ? undefined
      : { rejectUnauthorized: false },
  });

  const db = drizzle(pool, { schema });

  try {
    // 1. Seed 5 Council Members
    for (const member of SEED_MEMBERS) {
      await db
        .insert(schema.members)
        .values(member)
        .onConflictDoNothing({ target: schema.members.id });
    }
    console.log(`✅ Seeded ${SEED_MEMBERS.length} Council members.`);

    // 2. Seed Inaugural Restaurant (Urban Choola) + 5 Sheffield Queue Targets
    for (const restaurant of SEED_RESTAURANTS) {
      await db
        .insert(schema.restaurants)
        .values(restaurant)
        .onConflictDoNothing({ target: schema.restaurants.id });
    }
    console.log(`✅ Seeded ${SEED_RESTAURANTS.length} Sheffield curry houses.`);

    // 3. Seed Liam Bagge's Inaugural Urban Choola Ballot
    for (const ballot of SEED_BALLOTS) {
      await db
        .insert(schema.ballots)
        .values(ballot)
        .onConflictDoNothing({ target: schema.ballots.id });
    }
    console.log(
      `✅ Seeded ${SEED_BALLOTS.length} inaugural ballot (Liam Bagge @ Urban Choola).`
    );

    // 4. Seed initial Queue Upvotes
    for (const upvote of SEED_UPVOTES) {
      await db
        .insert(schema.upvotes)
        .values(upvote)
        .onConflictDoNothing({ target: schema.upvotes.id });
    }
    console.log(`✅ Seeded ${SEED_UPVOTES.length} queue upvotes.`);

    // 4b. Seed Boost Bar™ tokens
    for (const boost of SEED_BOOSTS) {
      await db
        .insert(schema.boosts)
        .values(boost)
        .onConflictDoNothing({ target: schema.boosts.memberId });
    }
    console.log(`✅ Seeded ${SEED_BOOSTS.length} active Boost Bar™ token.`);

    // 5. Seed Sacred Texts / In-Jokes
    for (const lore of SEED_LORE) {
      await db
        .insert(schema.loreEntries)
        .values(lore)
        .onConflictDoNothing({ target: schema.loreEntries.id });
    }
    console.log(`✅ Seeded ${SEED_LORE.length} Sacred Texts / In-Jokes.`);

    console.log("🔥 The Curry Conglomerate database is sealed and ready.");
  } finally {
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
