import crypto from "crypto";
import fs from "fs";
import path from "path";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured, schema } from "./index";
import {
  getMemberAvatarImage,
  REMOVED_PLACEHOLDER_RESTAURANT_IDS,
  SEED_BALLOTS,
  SEED_BOOSTS,
  SEED_LORE,
  SEED_MEMBERS,
  SEED_RESTAURANTS,
  SEED_UPVOTES,
} from "./seed-data";
import { computeRestaurantStats } from "@/lib/scoring";
import type {
  AppBootstrapPayload,
  BallotRecord,
  CommentRecord,
  ConclavePlan,
  DishRecord,
  LoreEntryRecord,
  MemberPublic,
  PhotoRecord,
  PredictionRecord,
  RestaurantRecord,
  RestaurantWithStats,
  RsvpStatus,
  TribunalRecord,
  TribunalVote,
} from "@/types";

export function hashPin(pin: string): string {
  return crypto
    .createHash("sha256")
    .update(`curry-conglomerate-v1::${pin}`)
    .digest("hex");
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface LocalVaultData {
  members: Array<
    Omit<MemberPublic, "boostedRestaurantId" | "avatarImage"> & {
      pinHash: string | null;
    }
  >;
  restaurants: RestaurantRecord[];
  ballots: BallotRecord[];
  upvotes: Array<{ id: string; restaurantId: string; memberId: string }>;
  boosts: Array<{ memberId: string; restaurantId: string }>;
  comments: CommentRecord[];
  photos: PhotoRecord[];
  dishes: DishRecord[];
  predictions: PredictionRecord[];
  tribunals: TribunalRecord[];
  conclave: ConclavePlan | null;
  lore: LoreEntryRecord[];
}

const LOCAL_VAULT_PATH = path.join(process.cwd(), "data", "local-store.json");

function createInitialVault(): LocalVaultData {
  const now = new Date().toISOString();
  return {
    members: SEED_MEMBERS.map((m) => ({
      id: m.id,
      name: m.name,
      shortName: m.shortName,
      nickname: m.nickname,
      avatarEmoji: m.avatarEmoji,
      isWoody: m.isWoody,
      accentColor: m.accentColor,
      pinHash: m.pinHash,
      hasPin: Boolean(m.pinHash),
    })),
    restaurants: SEED_RESTAURANTS.map((r) => ({
      ...r,
      createdAt: now,
    })),
    ballots: SEED_BALLOTS.map((b) => ({
      ...b,
      updatedAt: now,
    })),
    upvotes: [...SEED_UPVOTES],
    boosts: [...SEED_BOOSTS],
    comments: [
      {
        id: "cmt-inaugural-1",
        restaurantId: "urban-choola",
        memberId: "liam-bagge",
        body: "Starters slapped, no wipes was criminal, and £4.50 for a 0% nearly ended me.",
        reactions: { "💀": ["luke", "sam"], "🍺": ["james"] },
        createdAt: now,
      },
    ],
    photos: [],
    dishes: [
      {
        id: "dish-inaugural-1",
        restaurantId: "urban-choola",
        memberId: "liam-bagge",
        dishName: "Tandoori Chicken Chaat",
        verdict: "must_order",
        note: "Carried the starter score to an 8.",
        createdAt: now,
      },
    ],
    predictions: [],
    tribunals: [],
    conclave: null,
    lore: SEED_LORE.map((l) => ({
      ...l,
      category: l.category as LoreEntryRecord["category"],
      triggerTag: l.triggerTag as LoreEntryRecord["triggerTag"],
    })),
  };
}

function readLocalVault(): LocalVaultData {
  try {
    if (!fs.existsSync(LOCAL_VAULT_PATH)) {
      const initial = createInitialVault();
      writeLocalVault(initial);
      return initial;
    }
    const raw = fs.readFileSync(LOCAL_VAULT_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<LocalVaultData>;
    const initial = createInitialVault();
    const vault: LocalVaultData = {
      members: parsed.members ?? initial.members,
      restaurants: parsed.restaurants ?? [],
      ballots: parsed.ballots ?? [],
      upvotes: parsed.upvotes ?? [],
      boosts: parsed.boosts ?? initial.boosts,
      comments: parsed.comments ?? initial.comments,
      photos: parsed.photos ?? [],
      dishes: parsed.dishes ?? initial.dishes,
      predictions: parsed.predictions ?? [],
      tribunals: parsed.tribunals ?? [],
      conclave: parsed.conclave ?? null,
      lore: parsed.lore ?? initial.lore,
    };

    let dirty = false;
    const now = new Date().toISOString();

    // Ensure all 6 members (including Si Curry Croft) exist
    const memberIds = new Set(vault.members.map((m) => m.id));
    for (const sm of SEED_MEMBERS) {
      if (!memberIds.has(sm.id)) {
        vault.members.push({
          id: sm.id,
          name: sm.name,
          shortName: sm.shortName,
          nickname: sm.nickname,
          avatarEmoji: sm.avatarEmoji,
          isWoody: sm.isWoody,
          accentColor: sm.accentColor,
          pinHash: sm.pinHash,
          hasPin: Boolean(sm.pinHash),
        });
        dirty = true;
      }
    }

    // Remove unused non-existent placeholder spots & update verified Sheffield coordinates
    const ballotRestIds = new Set(vault.ballots.map((b) => b.restaurantId));
    const removedSet = new Set(REMOVED_PLACEHOLDER_RESTAURANT_IDS);
    const beforeLen = vault.restaurants.length;
    vault.restaurants = vault.restaurants.filter(
      (r) =>
        !(
          removedSet.has(r.id) &&
          r.status === "queued" &&
          !ballotRestIds.has(r.id)
        )
    );
    if (vault.restaurants.length !== beforeLen) dirty = true;

    const restById = new Map(vault.restaurants.map((r) => [r.id, r]));
    for (const seedRest of SEED_RESTAURANTS) {
      const existing = restById.get(seedRest.id);
      if (!existing) {
        vault.restaurants.push({ ...seedRest, createdAt: now });
        dirty = true;
      } else if (
        existing.lat !== seedRest.lat ||
        existing.lng !== seedRest.lng ||
        existing.address !== seedRest.address ||
        existing.postcode !== seedRest.postcode ||
        existing.area !== seedRest.area
      ) {
        existing.name = seedRest.name;
        existing.address = seedRest.address;
        existing.area = seedRest.area;
        existing.postcode = seedRest.postcode;
        existing.lat = seedRest.lat;
        existing.lng = seedRest.lng;
        dirty = true;
      }
    }

    if (vault.conclave && !vault.conclave.venueVotes) {
      vault.conclave.venueVotes = vault.conclave.restaurantId
        ? { "liam-bagge": vault.conclave.restaurantId }
        : {};
      dirty = true;
    }

    if (dirty) writeLocalVault(vault);
    return vault;
  } catch {
    return createInitialVault();
  }
}

function writeLocalVault(data: LocalVaultData): void {
  try {
    const dir = path.dirname(LOCAL_VAULT_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(LOCAL_VAULT_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // Safe no-op on read-only FS
  }
}

function assembleBootstrap(
  storageMode: "neon-postgres" | "local-vault",
  members: Omit<MemberPublic, "boostedRestaurantId" | "avatarImage">[],
  restaurants: RestaurantRecord[],
  ballots: BallotRecord[],
  upvotes: Array<{ restaurantId: string; memberId: string }>,
  boosts: Array<{ restaurantId: string; memberId: string }>,
  comments: CommentRecord[],
  photos: PhotoRecord[],
  dishes: DishRecord[],
  predictions: PredictionRecord[],
  tribunals: TribunalRecord[],
  conclave: ConclavePlan | null,
  lore: LoreEntryRecord[]
): AppBootstrapPayload {
  const ballotsByRest = new Map<string, BallotRecord[]>();
  for (const b of ballots) {
    const list = ballotsByRest.get(b.restaurantId) ?? [];
    list.push(b);
    ballotsByRest.set(b.restaurantId, list);
  }

  const commentsByRest = new Map<string, CommentRecord[]>();
  for (const c of comments) {
    const list = commentsByRest.get(c.restaurantId) ?? [];
    list.push(c);
    commentsByRest.set(c.restaurantId, list);
  }

  const photosByRest = new Map<string, PhotoRecord[]>();
  for (const p of photos) {
    const list = photosByRest.get(p.restaurantId) ?? [];
    list.push(p);
    photosByRest.set(p.restaurantId, list);
  }

  const dishesByRest = new Map<string, DishRecord[]>();
  for (const d of dishes) {
    const list = dishesByRest.get(d.restaurantId) ?? [];
    list.push(d);
    dishesByRest.set(d.restaurantId, list);
  }

  const predictionsByRest = new Map<string, PredictionRecord[]>();
  for (const p of predictions) {
    const list = predictionsByRest.get(p.restaurantId) ?? [];
    list.push(p);
    predictionsByRest.set(p.restaurantId, list);
  }

  const tribunalsByRest = new Map<string, TribunalRecord[]>();
  for (const t of tribunals) {
    const list = tribunalsByRest.get(t.restaurantId) ?? [];
    list.push(t);
    tribunalsByRest.set(t.restaurantId, list);
  }

  const upvotesByRest = new Map<string, string[]>();
  for (const u of upvotes) {
    const list = upvotesByRest.get(u.restaurantId) ?? [];
    list.push(u.memberId);
    upvotesByRest.set(u.restaurantId, list);
  }

  const boostsByRest = new Map<string, string[]>();
  const boostByMember = new Map<string, string>();
  for (const b of boosts) {
    const list = boostsByRest.get(b.restaurantId) ?? [];
    list.push(b.memberId);
    boostsByRest.set(b.restaurantId, list);
    boostByMember.set(b.memberId, b.restaurantId);
  }

  const fullMembers: MemberPublic[] = members.map((m) => ({
    ...m,
    avatarImage: getMemberAvatarImage(m.id),
    boostedRestaurantId: boostByMember.get(m.id) ?? null,
  }));

  const enriched: RestaurantWithStats[] = restaurants.map((r) => {
    const rBallots = ballotsByRest.get(r.id) ?? [];
    const rUpvotes = upvotesByRest.get(r.id) ?? [];
    const rBoosts = boostsByRest.get(r.id) ?? [];
    return {
      ...r,
      ballots: rBallots,
      comments: commentsByRest.get(r.id) ?? [],
      photos: photosByRest.get(r.id) ?? [],
      dishes: dishesByRest.get(r.id) ?? [],
      predictions: predictionsByRest.get(r.id) ?? [],
      tribunals: tribunalsByRest.get(r.id) ?? [],
      upvoteMemberIds: rUpvotes,
      upvoteCount: rUpvotes.length,
      boostMemberIds: rBoosts,
      boostCount: rBoosts.length,
      queuePower: rUpvotes.length + rBoosts.length * 3,
      stats: computeRestaurantStats(rBallots, fullMembers),
    };
  });

  return {
    storageMode,
    members: fullMembers,
    restaurants: enriched,
    lore,
    conclave,
  };
}

let _neonInitPromise: Promise<void> | null = null;

async function ensureNeonInitialized(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (_neonInitPromise) return _neonInitPromise;

  _neonInitPromise = (async () => {
    const db = getDb();

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS members (
        id text PRIMARY KEY,
        name text NOT NULL,
        short_name text NOT NULL,
        nickname text NOT NULL,
        avatar_emoji text NOT NULL,
        is_woody boolean NOT NULL DEFAULT false,
        accent_color text NOT NULL,
        pin_hash text,
        created_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS restaurants (
        id text PRIMARY KEY,
        name text NOT NULL,
        address text NOT NULL,
        area text NOT NULL,
        postcode text NOT NULL,
        lat double precision NOT NULL,
        lng double precision NOT NULL,
        status text NOT NULL DEFAULT 'queued',
        visit_date text,
        is_byob boolean NOT NULL DEFAULT false,
        signature_dish text,
        trivia_fact text,
        nominated_by_id text REFERENCES members(id) ON DELETE SET NULL,
        created_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS ballots (
        id text PRIMARY KEY,
        restaurant_id text NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        ambience double precision NOT NULL,
        price double precision NOT NULL,
        price_per_person double precision,
        price_manual_override boolean NOT NULL DEFAULT false,
        service double precision NOT NULL,
        starters double precision NOT NULL,
        mains double precision NOT NULL,
        popadoms double precision NOT NULL,
        after_care double precision NOT NULL,
        hot_wipes_provided boolean,
        mints_provided boolean NOT NULL DEFAULT false,
        after_care_note text,
        drinks double precision NOT NULL,
        zero_beer_price double precision,
        ginger_beer_status text DEFAULT 'untested',
        drinks_note text,
        overall_notes text,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS ballots_restaurant_member_idx
      ON ballots (restaurant_id, member_id);
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS upvotes (
        id text PRIMARY KEY,
        restaurant_id text NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        created_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS upvotes_restaurant_member_idx
      ON upvotes (restaurant_id, member_id);
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS boosts (
        member_id text PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
        restaurant_id text NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        updated_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS comments (
        id text PRIMARY KEY,
        restaurant_id text NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        body text NOT NULL,
        reactions_json text NOT NULL DEFAULT '{}',
        created_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS photos (
        id text PRIMARY KEY,
        restaurant_id text NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        data_url text NOT NULL,
        caption text,
        kind text NOT NULL DEFAULT 'group',
        created_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS dishes (
        id text PRIMARY KEY,
        restaurant_id text NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        dish_name text NOT NULL,
        verdict text NOT NULL DEFAULT 'must_order',
        note text,
        created_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS conclave (
        id text PRIMARY KEY,
        restaurant_id text REFERENCES restaurants(id) ON DELETE SET NULL,
        event_date text NOT NULL,
        event_time text NOT NULL DEFAULT '19:30',
        pre_drinks_note text,
        rsvps_json text NOT NULL DEFAULT '{}',
        venue_votes_json text NOT NULL DEFAULT '{}',
        updated_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      ALTER TABLE conclave
      ADD COLUMN IF NOT EXISTS venue_votes_json text NOT NULL DEFAULT '{}';
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS predictions (
        id text PRIMARY KEY,
        restaurant_id text NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        predicted_score double precision NOT NULL,
        predicted_price double precision NOT NULL,
        predicted_wipes boolean NOT NULL DEFAULT true,
        predicted_zero_over_four boolean NOT NULL DEFAULT true,
        updated_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS predictions_restaurant_member_idx
      ON predictions (restaurant_id, member_id);
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS tribunals (
        ballot_id text PRIMARY KEY REFERENCES ballots(id) ON DELETE CASCADE,
        restaurant_id text NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        accused_member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        flagged_by_member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        reason text NOT NULL,
        votes_json text NOT NULL DEFAULT '{}',
        created_at timestamp NOT NULL DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS lore_entries (
        id text PRIMARY KEY,
        quote text NOT NULL,
        category text NOT NULL DEFAULT 'toast',
        trigger_tag text NOT NULL DEFAULT 'general',
        author_member_id text REFERENCES members(id) ON DELETE SET NULL,
        enabled boolean NOT NULL DEFAULT true,
        created_at timestamp NOT NULL DEFAULT now()
      );
    `);

    const existingMembers = await db
      .select({ id: schema.members.id })
      .from(schema.members)
      .limit(1);

    if (existingMembers.length === 0) {
      for (const m of SEED_MEMBERS) {
        await db
          .insert(schema.members)
          .values(m)
          .onConflictDoNothing({ target: schema.members.id });
      }
      for (const r of SEED_RESTAURANTS) {
        await db
          .insert(schema.restaurants)
          .values(r)
          .onConflictDoNothing({ target: schema.restaurants.id });
      }
      for (const b of SEED_BALLOTS) {
        await db
          .insert(schema.ballots)
          .values(b)
          .onConflictDoNothing({ target: schema.ballots.id });
      }
      for (const u of SEED_UPVOTES) {
        await db
          .insert(schema.upvotes)
          .values(u)
          .onConflictDoNothing({ target: schema.upvotes.id });
      }
      for (const bo of SEED_BOOSTS) {
        await db
          .insert(schema.boosts)
          .values(bo)
          .onConflictDoNothing({ target: schema.boosts.memberId });
      }
      for (const l of SEED_LORE) {
        await db
          .insert(schema.loreEntries)
          .values(l)
          .onConflictDoNothing({ target: schema.loreEntries.id });
      }
    } else {
      // Ensure all 6 Council members exist & update Draycott's default nickname to Dual Wielder
      for (const m of SEED_MEMBERS) {
        await db
          .insert(schema.members)
          .values(m)
          .onConflictDoNothing({ target: schema.members.id });
      }
      await db.execute(sql`
        UPDATE members
        SET nickname = 'Dual Wielder'
        WHERE id = 'liam-draycott' AND nickname = 'Chancellor of the Balti';
      `);
      await db.execute(sql`
        UPDATE members
        SET nickname = 'Barely Beats the Race Cut-Off'
        WHERE id = 'luke' AND nickname = 'Grand Vizier of Popadoms';
      `);
      await db.execute(sql`
        UPDATE lore_entries
        SET quote = 'Luke barely beats the race cut-off — still can''t get a sub-20 5K.'
        WHERE id = 'lore-luke-ai';
      `);

      // Seed any newly added Inbetweeners / group Sacred Texts without touching existing lore
      for (const l of SEED_LORE) {
        await db
          .insert(schema.loreEntries)
          .values(l)
          .onConflictDoNothing({ target: schema.loreEntries.id });
      }

      // Cleanly remove 3 unused non-existent placeholder spots only if still queued with 0 ballots
      for (const placeholderId of REMOVED_PLACEHOLDER_RESTAURANT_IDS) {
        await db.execute(sql`
          DELETE FROM restaurants
          WHERE id = ${placeholderId}
            AND status = 'queued'
            AND NOT EXISTS (SELECT 1 FROM ballots WHERE ballots.restaurant_id = restaurants.id);
        `);
      }

      // Sync official Ordnance Survey coordinates & real Sheffield addresses without touching status/ballots/photos/votes!
      const existingRests = await db
        .select({
          id: schema.restaurants.id,
          lat: schema.restaurants.lat,
          lng: schema.restaurants.lng,
          address: schema.restaurants.address,
          postcode: schema.restaurants.postcode,
          area: schema.restaurants.area,
        })
        .from(schema.restaurants);
      const existingMap = new Map(existingRests.map((r) => [r.id, r]));

      for (const r of SEED_RESTAURANTS) {
        const cur = existingMap.get(r.id);
        if (!cur) {
          await db
            .insert(schema.restaurants)
            .values(r)
            .onConflictDoNothing({ target: schema.restaurants.id });
        } else if (
          Math.abs(cur.lat - r.lat) > 0.00001 ||
          Math.abs(cur.lng - r.lng) > 0.00001 ||
          cur.address !== r.address ||
          cur.postcode !== r.postcode ||
          cur.area !== r.area
        ) {
          await db
            .update(schema.restaurants)
            .set({
              name: r.name,
              address: r.address,
              area: r.area,
              postcode: r.postcode,
              lat: r.lat,
              lng: r.lng,
            })
            .where(eq(schema.restaurants.id, r.id));
        }
      }

      // Migrate existing Conclave into fair Venue Voting Poll preserving both Liam's and Sam's picks
      const [existingConclave] = await db
        .select()
        .from(schema.conclave)
        .where(eq(schema.conclave.id, "next"))
        .limit(1);
      if (existingConclave) {
        const curVotes = safeJsonParse<Record<string, string>>(
          existingConclave.venueVotesJson,
          {}
        );
        if (Object.keys(curVotes).length === 0 && existingConclave.restaurantId) {
          const seededVotes: Record<string, string> = {
            "liam-bagge": existingConclave.restaurantId,
          };
          const [samBoost] = await db
            .select()
            .from(schema.boosts)
            .where(eq(schema.boosts.memberId, "sam"))
            .limit(1);
          if (samBoost && samBoost.restaurantId !== existingConclave.restaurantId) {
            seededVotes["sam"] = samBoost.restaurantId;
          }
          await db
            .update(schema.conclave)
            .set({ venueVotesJson: JSON.stringify(seededVotes) })
            .where(eq(schema.conclave.id, "next"));
        }
      }
    }

    // Seed inaugural Urban Choola comment & dish once if tables are empty
    const existingComments = await db
      .select({ id: schema.comments.id })
      .from(schema.comments)
      .limit(1);
    if (existingComments.length === 0) {
      await db
        .insert(schema.comments)
        .values({
          id: "cmt-inaugural-1",
          restaurantId: "urban-choola",
          memberId: "liam-bagge",
          body: "Starters slapped, no wipes was criminal, and £4.50 for a 0% nearly ended me.",
          reactionsJson: JSON.stringify({
            "💀": ["luke", "sam"],
            "🍺": ["james"],
          }),
        })
        .onConflictDoNothing();
    }

    const existingDishes = await db
      .select({ id: schema.dishes.id })
      .from(schema.dishes)
      .limit(1);
    if (existingDishes.length === 0) {
      await db
        .insert(schema.dishes)
        .values({
          id: "dish-inaugural-1",
          restaurantId: "urban-choola",
          memberId: "liam-bagge",
          dishName: "Tandoori Chicken Chaat",
          verdict: "must_order",
          note: "Carried the starter score to an 8.",
        })
        .onConflictDoNothing();
    }
  })().catch((err) => {
    _neonInitPromise = null;
    throw err;
  });

  return _neonInitPromise;
}

async function getReadyDb() {
  await ensureNeonInitialized();
  return getDb();
}

export async function getBootstrapData(): Promise<AppBootstrapPayload> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const publicMembers = vault.members.map((m) => ({
      id: m.id,
      name: m.name,
      shortName: m.shortName,
      nickname: m.nickname,
      avatarEmoji: m.avatarEmoji,
      isWoody: m.isWoody,
      accentColor: m.accentColor,
      hasPin: Boolean(m.pinHash),
    }));
    return assembleBootstrap(
      "local-vault",
      publicMembers,
      vault.restaurants,
      vault.ballots,
      vault.upvotes,
      vault.boosts,
      vault.comments,
      vault.photos,
      vault.dishes,
      vault.predictions,
      vault.tribunals,
      vault.conclave,
      vault.lore
    );
  }

  const db = await getReadyDb();
  const [
    memberRows,
    restRows,
    ballotRows,
    upvoteRows,
    boostRows,
    commentRows,
    photoRows,
    dishRows,
    predictionRows,
    tribunalRows,
    conclaveRows,
    loreRows,
  ] = await Promise.all([
    db.select().from(schema.members),
    db
      .select()
      .from(schema.restaurants)
      .orderBy(desc(schema.restaurants.createdAt)),
    db.select().from(schema.ballots),
    db.select().from(schema.upvotes),
    db.select().from(schema.boosts),
    db.select().from(schema.comments).orderBy(desc(schema.comments.createdAt)),
    db.select().from(schema.photos).orderBy(desc(schema.photos.createdAt)),
    db.select().from(schema.dishes).orderBy(desc(schema.dishes.createdAt)),
    db
      .select()
      .from(schema.predictions)
      .orderBy(desc(schema.predictions.updatedAt)),
    db
      .select()
      .from(schema.tribunals)
      .orderBy(desc(schema.tribunals.createdAt)),
    db.select().from(schema.conclave).limit(1),
    db
      .select()
      .from(schema.loreEntries)
      .orderBy(desc(schema.loreEntries.createdAt)),
  ]);

  const seatOrder = new Map(SEED_MEMBERS.map((m, idx) => [m.id, idx]));
  const publicMembers = memberRows
    .sort((a, b) => (seatOrder.get(a.id) ?? 99) - (seatOrder.get(b.id) ?? 99))
    .map((m) => ({
      id: m.id,
      name: m.name,
      shortName: m.shortName,
      nickname: m.nickname,
      avatarEmoji: m.avatarEmoji,
      isWoody: m.isWoody,
      accentColor: m.accentColor,
      hasPin: Boolean(m.pinHash),
    }));

  const restaurants: RestaurantRecord[] = restRows.map((r) => ({
    id: r.id,
    name: r.name,
    address: r.address,
    area: r.area,
    postcode: r.postcode,
    lat: r.lat,
    lng: r.lng,
    status: r.status === "visited" ? "visited" : "queued",
    visitDate: r.visitDate,
    isByob: r.isByob,
    signatureDish: r.signatureDish,
    triviaFact: r.triviaFact,
    nominatedById: r.nominatedById,
    createdAt: r.createdAt?.toISOString(),
  }));

  const ballots: BallotRecord[] = ballotRows.map((b) => ({
    id: b.id,
    restaurantId: b.restaurantId,
    memberId: b.memberId,
    ambience: b.ambience,
    price: b.price,
    pricePerPerson: b.pricePerPerson,
    priceManualOverride: b.priceManualOverride,
    service: b.service,
    starters: b.starters,
    mains: b.mains,
    popadoms: b.popadoms,
    afterCare: b.afterCare,
    hotWipesProvided: b.hotWipesProvided,
    mintsProvided: b.mintsProvided,
    afterCareNote: b.afterCareNote,
    drinks: b.drinks,
    zeroBeerPrice: b.zeroBeerPrice,
    gingerBeerStatus: b.gingerBeerStatus,
    drinksNote: b.drinksNote,
    overallNotes: b.overallNotes,
    updatedAt: b.updatedAt?.toISOString(),
  }));

  const comments: CommentRecord[] = commentRows.map((c) => ({
    id: c.id,
    restaurantId: c.restaurantId,
    memberId: c.memberId,
    body: c.body,
    reactions: safeJsonParse<Record<string, string[]>>(c.reactionsJson, {}),
    createdAt: c.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  const photos: PhotoRecord[] = photoRows.map((p) => ({
    id: p.id,
    restaurantId: p.restaurantId,
    memberId: p.memberId,
    dataUrl: p.dataUrl,
    caption: p.caption,
    kind: (p.kind as PhotoRecord["kind"]) || "group",
    createdAt: p.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  const dishes: DishRecord[] = dishRows.map((d) => ({
    id: d.id,
    restaurantId: d.restaurantId,
    memberId: d.memberId,
    dishName: d.dishName,
    verdict: (d.verdict as DishRecord["verdict"]) || "must_order",
    note: d.note,
    createdAt: d.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  const predictions: PredictionRecord[] = predictionRows.map((p) => ({
    id: p.id,
    restaurantId: p.restaurantId,
    memberId: p.memberId,
    predictedScore: p.predictedScore,
    predictedPrice: p.predictedPrice,
    predictedWipes: p.predictedWipes,
    predictedZeroOverFour: p.predictedZeroOverFour,
    updatedAt: p.updatedAt?.toISOString() ?? new Date().toISOString(),
  }));

  const tribunals: TribunalRecord[] = tribunalRows.map((t) => ({
    ballotId: t.ballotId,
    restaurantId: t.restaurantId,
    accusedMemberId: t.accusedMemberId,
    flaggedByMemberId: t.flaggedByMemberId,
    reason: t.reason,
    votes: safeJsonParse<Record<string, TribunalVote>>(t.votesJson, {}),
    createdAt: t.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  const conclaveRow = conclaveRows[0];
  const conclave: ConclavePlan | null = conclaveRow
    ? {
        id: conclaveRow.id,
        restaurantId: conclaveRow.restaurantId,
        eventDate: conclaveRow.eventDate,
        eventTime: conclaveRow.eventTime,
        preDrinksNote: conclaveRow.preDrinksNote,
        rsvps: safeJsonParse<Record<string, RsvpStatus>>(
          conclaveRow.rsvpsJson,
          {}
        ),
        venueVotes: safeJsonParse<Record<string, string>>(
          conclaveRow.venueVotesJson,
          {}
        ),
      }
    : null;

  const lore: LoreEntryRecord[] = loreRows.map((l) => ({
    id: l.id,
    quote: l.quote,
    category: l.category as LoreEntryRecord["category"],
    triggerTag: l.triggerTag as LoreEntryRecord["triggerTag"],
    authorMemberId: l.authorMemberId,
    enabled: l.enabled,
  }));

  return assembleBootstrap(
    "neon-postgres",
    publicMembers,
    restaurants,
    ballots,
    upvoteRows,
    boostRows,
    comments,
    photos,
    dishes,
    predictions,
    tribunals,
    conclave,
    lore
  );
}

export async function verifyMemberPin(
  memberId: string,
  pin: string
): Promise<boolean> {
  const hashed = hashPin(pin);
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const member = vault.members.find((m) => m.id === memberId);
    if (!member) return false;
    if (!member.pinHash) return true;
    return member.pinHash === hashed;
  }

  const db = await getReadyDb();
  const [member] = await db
    .select()
    .from(schema.members)
    .where(eq(schema.members.id, memberId))
    .limit(1);
  if (!member) return false;
  if (!member.pinHash) return true;
  return member.pinHash === hashed;
}

export async function updateMemberProfile(input: {
  memberId: string;
  nickname?: string;
  avatarEmoji?: string;
  pin?: string | null;
  currentPin?: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const member = vault.members.find((m) => m.id === input.memberId);
    if (!member) return { ok: false, error: "Council member not found" };

    if (input.pin !== undefined) {
      if (member.pinHash && input.currentPin) {
        if (member.pinHash !== hashPin(input.currentPin)) {
          return { ok: false, error: "Incorrect current PIN" };
        }
      } else if (member.pinHash && !input.currentPin) {
        return {
          ok: false,
          error: "Current PIN required to change or remove lock",
        };
      }
      member.pinHash = input.pin ? hashPin(input.pin) : null;
      member.hasPin = Boolean(member.pinHash);
    }

    if (typeof input.nickname === "string" && input.nickname.trim()) {
      member.nickname = input.nickname.trim().slice(0, 60);
    }
    if (typeof input.avatarEmoji === "string" && input.avatarEmoji.trim()) {
      member.avatarEmoji = input.avatarEmoji.trim().slice(0, 8);
    }
    writeLocalVault(vault);
    return { ok: true };
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(schema.members)
    .where(eq(schema.members.id, input.memberId))
    .limit(1);
  if (!existing) return { ok: false, error: "Council member not found" };

  const updates: Partial<typeof schema.members.$inferInsert> = {};
  if (typeof input.nickname === "string" && input.nickname.trim()) {
    updates.nickname = input.nickname.trim().slice(0, 60);
  }
  if (typeof input.avatarEmoji === "string" && input.avatarEmoji.trim()) {
    updates.avatarEmoji = input.avatarEmoji.trim().slice(0, 8);
  }
  if (input.pin !== undefined) {
    if (existing.pinHash) {
      if (!input.currentPin || existing.pinHash !== hashPin(input.currentPin)) {
        return { ok: false, error: "Incorrect current PIN" };
      }
    }
    updates.pinHash = input.pin ? hashPin(input.pin) : null;
  }

  if (Object.keys(updates).length > 0) {
    await db
      .update(schema.members)
      .set(updates)
      .where(eq(schema.members.id, input.memberId));
  }
  return { ok: true };
}

export async function createRestaurant(input: {
  name: string;
  address: string;
  area: string;
  postcode: string;
  lat: number;
  lng: number;
  status: "visited" | "queued";
  visitDate?: string | null;
  isByob: boolean;
  signatureDish?: string | null;
  triviaFact?: string | null;
  nominatedById?: string | null;
}): Promise<RestaurantRecord> {
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const id = `${slug || "curry-house"}-${Date.now().toString(36).slice(-4)}`;

  const record: RestaurantRecord = {
    id,
    name: input.name.trim(),
    address: input.address.trim(),
    area: input.area.trim() || "Sheffield",
    postcode: input.postcode.trim().toUpperCase(),
    lat: input.lat,
    lng: input.lng,
    status: input.status,
    visitDate:
      input.status === "visited"
        ? input.visitDate || new Date().toISOString().slice(0, 10)
        : null,
    isByob: Boolean(input.isByob),
    signatureDish: input.signatureDish?.trim() || null,
    triviaFact: input.triviaFact?.trim() || null,
    nominatedById: input.nominatedById || null,
    createdAt: new Date().toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.restaurants.unshift(record);
    if (record.status === "queued" && record.nominatedById) {
      vault.upvotes.push({
        id: `${record.id}__${record.nominatedById}`,
        restaurantId: record.id,
        memberId: record.nominatedById,
      });
    }
    writeLocalVault(vault);
    return record;
  }

  const db = await getReadyDb();
  await db.insert(schema.restaurants).values({
    id: record.id,
    name: record.name,
    address: record.address,
    area: record.area,
    postcode: record.postcode,
    lat: record.lat,
    lng: record.lng,
    status: record.status,
    visitDate: record.visitDate,
    isByob: record.isByob,
    signatureDish: record.signatureDish,
    triviaFact: record.triviaFact,
    nominatedById: record.nominatedById,
  });

  if (record.status === "queued" && record.nominatedById) {
    await db
      .insert(schema.upvotes)
      .values({
        id: `${record.id}__${record.nominatedById}`,
        restaurantId: record.id,
        memberId: record.nominatedById,
      })
      .onConflictDoNothing();
  }

  return record;
}

export async function graduateRestaurant(
  restaurantId: string,
  visitDate?: string
): Promise<boolean> {
  const dateStr = visitDate || new Date().toISOString().slice(0, 10);
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const rest = vault.restaurants.find((r) => r.id === restaurantId);
    if (!rest) return false;
    rest.status = "visited";
    rest.visitDate = dateStr;
    vault.boosts = vault.boosts.filter((b) => b.restaurantId !== restaurantId);
    writeLocalVault(vault);
    return true;
  }

  const db = await getReadyDb();
  const updated = await db
    .update(schema.restaurants)
    .set({ status: "visited", visitDate: dateStr })
    .where(eq(schema.restaurants.id, restaurantId))
    .returning({ id: schema.restaurants.id });

  if (updated.length > 0) {
    await db
      .delete(schema.boosts)
      .where(eq(schema.boosts.restaurantId, restaurantId));
  }
  return updated.length > 0;
}

export async function toggleUpvote(
  restaurantId: string,
  memberId: string
): Promise<{ upvoted: boolean }> {
  const id = `${restaurantId}__${memberId}`;

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const idx = vault.upvotes.findIndex(
      (u) => u.restaurantId === restaurantId && u.memberId === memberId
    );
    if (idx >= 0) {
      vault.upvotes.splice(idx, 1);
      writeLocalVault(vault);
      return { upvoted: false };
    } else {
      vault.upvotes.push({ id, restaurantId, memberId });
      writeLocalVault(vault);
      return { upvoted: true };
    }
  }

  const db = await getReadyDb();
  const existing = await db
    .select()
    .from(schema.upvotes)
    .where(
      and(
        eq(schema.upvotes.restaurantId, restaurantId),
        eq(schema.upvotes.memberId, memberId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .delete(schema.upvotes)
      .where(
        and(
          eq(schema.upvotes.restaurantId, restaurantId),
          eq(schema.upvotes.memberId, memberId)
        )
      );
    return { upvoted: false };
  }

  await db
    .insert(schema.upvotes)
    .values({ id, restaurantId, memberId })
    .onConflictDoNothing();
  return { upvoted: true };
}

export async function toggleBoost(
  restaurantId: string,
  memberId: string
): Promise<{ boosted: boolean; movedFromId: string | null }> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const existing = vault.boosts.find((b) => b.memberId === memberId);
    if (existing && existing.restaurantId === restaurantId) {
      vault.boosts = vault.boosts.filter((b) => b.memberId !== memberId);
      writeLocalVault(vault);
      return { boosted: false, movedFromId: null };
    }
    const movedFromId = existing?.restaurantId ?? null;
    vault.boosts = vault.boosts.filter((b) => b.memberId !== memberId);
    vault.boosts.push({ memberId, restaurantId });
    writeLocalVault(vault);
    return { boosted: true, movedFromId };
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(schema.boosts)
    .where(eq(schema.boosts.memberId, memberId))
    .limit(1);

  if (existing && existing.restaurantId === restaurantId) {
    await db.delete(schema.boosts).where(eq(schema.boosts.memberId, memberId));
    return { boosted: false, movedFromId: null };
  }

  const movedFromId = existing?.restaurantId ?? null;
  await db
    .insert(schema.boosts)
    .values({ memberId, restaurantId, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.boosts.memberId,
      set: { restaurantId, updatedAt: new Date() },
    });

  return { boosted: true, movedFromId };
}

export async function upsertBallot(
  input: Omit<BallotRecord, "id" | "updatedAt">
): Promise<BallotRecord> {
  const id = `${input.restaurantId}__${input.memberId}`;
  const now = new Date();
  const record: BallotRecord = {
    ...input,
    id,
    updatedAt: now.toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const idx = vault.ballots.findIndex((b) => b.id === id);
    if (idx >= 0) {
      vault.ballots[idx] = record;
    } else {
      vault.ballots.push(record);
    }
    const rest = vault.restaurants.find((r) => r.id === input.restaurantId);
    if (rest && rest.status !== "visited") {
      rest.status = "visited";
      rest.visitDate = rest.visitDate || now.toISOString().slice(0, 10);
    }
    writeLocalVault(vault);
    return record;
  }

  const db = await getReadyDb();
  await db
    .insert(schema.ballots)
    .values({
      id,
      restaurantId: input.restaurantId,
      memberId: input.memberId,
      ambience: input.ambience,
      price: input.price,
      pricePerPerson: input.pricePerPerson,
      priceManualOverride: input.priceManualOverride,
      service: input.service,
      starters: input.starters,
      mains: input.mains,
      popadoms: input.popadoms,
      afterCare: input.afterCare,
      hotWipesProvided: input.hotWipesProvided,
      mintsProvided: input.mintsProvided,
      afterCareNote: input.afterCareNote,
      drinks: input.drinks,
      zeroBeerPrice: input.zeroBeerPrice,
      gingerBeerStatus: input.gingerBeerStatus,
      drinksNote: input.drinksNote,
      overallNotes: input.overallNotes,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.ballots.id,
      set: {
        ambience: input.ambience,
        price: input.price,
        pricePerPerson: input.pricePerPerson,
        priceManualOverride: input.priceManualOverride,
        service: input.service,
        starters: input.starters,
        mains: input.mains,
        popadoms: input.popadoms,
        afterCare: input.afterCare,
        hotWipesProvided: input.hotWipesProvided,
        mintsProvided: input.mintsProvided,
        afterCareNote: input.afterCareNote,
        drinks: input.drinks,
        zeroBeerPrice: input.zeroBeerPrice,
        gingerBeerStatus: input.gingerBeerStatus,
        drinksNote: input.drinksNote,
        overallNotes: input.overallNotes,
        updatedAt: now,
      },
    });

  await db
    .update(schema.restaurants)
    .set({ status: "visited" })
    .where(eq(schema.restaurants.id, input.restaurantId));

  return record;
}

// === COMMENTS & EMOJI REACTIONS ===
export async function addComment(input: {
  restaurantId: string;
  memberId: string;
  body: string;
}): Promise<CommentRecord> {
  const record: CommentRecord = {
    id: `cmt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    restaurantId: input.restaurantId,
    memberId: input.memberId,
    body: input.body.trim().slice(0, 600),
    reactions: {},
    createdAt: new Date().toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.comments.unshift(record);
    writeLocalVault(vault);
    return record;
  }

  const db = await getReadyDb();
  await db.insert(schema.comments).values({
    id: record.id,
    restaurantId: record.restaurantId,
    memberId: record.memberId,
    body: record.body,
    reactionsJson: "{}",
  });
  return record;
}

export async function toggleCommentReaction(input: {
  commentId: string;
  memberId: string;
  emoji: string;
}): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const c = vault.comments.find((x) => x.id === input.commentId);
    if (!c) return false;
    const list = new Set(c.reactions[input.emoji] ?? []);
    if (list.has(input.memberId)) list.delete(input.memberId);
    else list.add(input.memberId);
    if (list.size === 0) delete c.reactions[input.emoji];
    else c.reactions[input.emoji] = Array.from(list);
    writeLocalVault(vault);
    return true;
  }

  const db = await getReadyDb();
  const [row] = await db
    .select()
    .from(schema.comments)
    .where(eq(schema.comments.id, input.commentId))
    .limit(1);
  if (!row) return false;

  const reactions = safeJsonParse<Record<string, string[]>>(
    row.reactionsJson,
    {}
  );
  const list = new Set(reactions[input.emoji] ?? []);
  if (list.has(input.memberId)) list.delete(input.memberId);
  else list.add(input.memberId);
  if (list.size === 0) delete reactions[input.emoji];
  else reactions[input.emoji] = Array.from(list);

  await db
    .update(schema.comments)
    .set({ reactionsJson: JSON.stringify(reactions) })
    .where(eq(schema.comments.id, input.commentId));
  return true;
}

export async function deleteComment(commentId: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.comments = vault.comments.filter((c) => c.id !== commentId);
    writeLocalVault(vault);
    return true;
  }
  const db = await getReadyDb();
  await db.delete(schema.comments).where(eq(schema.comments.id, commentId));
  return true;
}

// === GROUP & EVIDENCE PHOTOS ===
export async function addPhoto(input: {
  restaurantId: string;
  memberId: string;
  dataUrl: string;
  caption?: string | null;
  kind: "group" | "food" | "evidence";
}): Promise<PhotoRecord> {
  const record: PhotoRecord = {
    id: `pho-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    restaurantId: input.restaurantId,
    memberId: input.memberId,
    dataUrl: input.dataUrl,
    caption: input.caption?.trim().slice(0, 140) || null,
    kind: input.kind,
    createdAt: new Date().toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.photos.unshift(record);
    writeLocalVault(vault);
    return record;
  }

  const db = await getReadyDb();
  await db.insert(schema.photos).values({
    id: record.id,
    restaurantId: record.restaurantId,
    memberId: record.memberId,
    dataUrl: record.dataUrl,
    caption: record.caption,
    kind: record.kind,
  });
  return record;
}

export async function deletePhoto(photoId: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.photos = vault.photos.filter((p) => p.id !== photoId);
    writeLocalVault(vault);
    return true;
  }
  const db = await getReadyDb();
  await db.delete(schema.photos).where(eq(schema.photos.id, photoId));
  return true;
}

// === DISH & ORDER LOG ===
export async function addDish(input: {
  restaurantId: string;
  memberId: string;
  dishName: string;
  verdict: "must_order" | "solid" | "skip";
  note?: string | null;
}): Promise<DishRecord> {
  const record: DishRecord = {
    id: `dsh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    restaurantId: input.restaurantId,
    memberId: input.memberId,
    dishName: input.dishName.trim().slice(0, 80),
    verdict: input.verdict,
    note: input.note?.trim().slice(0, 160) || null,
    createdAt: new Date().toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.dishes.unshift(record);
    writeLocalVault(vault);
    return record;
  }

  const db = await getReadyDb();
  await db.insert(schema.dishes).values({
    id: record.id,
    restaurantId: record.restaurantId,
    memberId: record.memberId,
    dishName: record.dishName,
    verdict: record.verdict,
    note: record.note,
  });
  return record;
}

export async function deleteDish(dishId: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.dishes = vault.dishes.filter((d) => d.id !== dishId);
    writeLocalVault(vault);
    return true;
  }
  const db = await getReadyDb();
  await db.delete(schema.dishes).where(eq(schema.dishes.id, dishId));
  return true;
}

function computeLeadingVenue(
  venueVotes: Record<string, string>,
  fallbackId: string | null
): string | null {
  const counts = new Map<string, number>();
  for (const restId of Object.values(venueVotes)) {
    counts.set(restId, (counts.get(restId) ?? 0) + 1);
  }
  if (counts.size === 0) return fallbackId;
  let bestId: string | null = null;
  let bestCount = -1;
  for (const [id, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestId = id;
    }
  }
  return bestId;
}

// === NEXT CURRY NIGHT CONCLAVE PLANNER, VENUE VOTE POLL & RSVP ===
export async function saveConclavePlan(input: {
  restaurantId?: string | null;
  eventDate: string;
  eventTime: string;
  preDrinksNote?: string | null;
  resetRsvps?: boolean;
  creatorMemberId?: string | null;
}): Promise<ConclavePlan> {
  const initialRsvps: Record<string, RsvpStatus> = {};
  if (input.creatorMemberId) {
    initialRsvps[input.creatorMemberId] = "in";
  }

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const prevRsvps = input.resetRsvps ? {} : vault.conclave?.rsvps ?? {};
    const rsvps = { ...prevRsvps, ...initialRsvps };
    const venueVotes = input.resetRsvps
      ? {}
      : { ...(vault.conclave?.venueVotes ?? {}) };
    if (input.creatorMemberId && input.restaurantId) {
      venueVotes[input.creatorMemberId] = input.restaurantId;
    }
    const leadingId = computeLeadingVenue(
      venueVotes,
      input.restaurantId ?? vault.conclave?.restaurantId ?? null
    );
    const plan: ConclavePlan = {
      id: "next",
      restaurantId: leadingId,
      eventDate: input.eventDate,
      eventTime: input.eventTime,
      preDrinksNote: input.preDrinksNote?.trim() || null,
      rsvps,
      venueVotes,
    };
    vault.conclave = plan;
    writeLocalVault(vault);
    return plan;
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(schema.conclave)
    .where(eq(schema.conclave.id, "next"))
    .limit(1);

  const prevRsvps = existing
    ? safeJsonParse<Record<string, RsvpStatus>>(existing.rsvpsJson, {})
    : {};
  const nextRsvps = input.resetRsvps
    ? initialRsvps
    : { ...prevRsvps, ...initialRsvps };

  const prevVotes = existing
    ? safeJsonParse<Record<string, string>>(existing.venueVotesJson, {})
    : {};
  const nextVotes = input.resetRsvps ? {} : { ...prevVotes };
  if (input.creatorMemberId && input.restaurantId) {
    nextVotes[input.creatorMemberId] = input.restaurantId;
  }
  const leadingId = computeLeadingVenue(
    nextVotes,
    input.restaurantId ?? existing?.restaurantId ?? null
  );

  await db
    .insert(schema.conclave)
    .values({
      id: "next",
      restaurantId: leadingId,
      eventDate: input.eventDate,
      eventTime: input.eventTime,
      preDrinksNote: input.preDrinksNote?.trim() || null,
      rsvpsJson: JSON.stringify(nextRsvps),
      venueVotesJson: JSON.stringify(nextVotes),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.conclave.id,
      set: {
        restaurantId: leadingId,
        eventDate: input.eventDate,
        eventTime: input.eventTime,
        preDrinksNote: input.preDrinksNote?.trim() || null,
        rsvpsJson: JSON.stringify(nextRsvps),
        venueVotesJson: JSON.stringify(nextVotes),
        updatedAt: new Date(),
      },
    });

  return {
    id: "next",
    restaurantId: leadingId,
    eventDate: input.eventDate,
    eventTime: input.eventTime,
    preDrinksNote: input.preDrinksNote?.trim() || null,
    rsvps: nextRsvps,
    venueVotes: nextVotes,
  };
}

export async function voteConclaveVenue(
  memberId: string,
  restaurantId: string | null
): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    if (!vault.conclave) return false;
    const votes = { ...(vault.conclave.venueVotes ?? {}) };
    if (!restaurantId || votes[memberId] === restaurantId) {
      delete votes[memberId];
    } else {
      votes[memberId] = restaurantId;
    }
    vault.conclave.venueVotes = votes;
    vault.conclave.restaurantId = computeLeadingVenue(votes, null);
    writeLocalVault(vault);
    return true;
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(schema.conclave)
    .where(eq(schema.conclave.id, "next"))
    .limit(1);
  if (!existing) return false;

  const votes = safeJsonParse<Record<string, string>>(
    existing.venueVotesJson,
    {}
  );
  if (!restaurantId || votes[memberId] === restaurantId) {
    delete votes[memberId];
  } else {
    votes[memberId] = restaurantId;
  }
  const leadingId = computeLeadingVenue(votes, null);

  await db
    .update(schema.conclave)
    .set({
      venueVotesJson: JSON.stringify(votes),
      restaurantId: leadingId,
      updatedAt: new Date(),
    })
    .where(eq(schema.conclave.id, "next"));
  return true;
}

export async function setConclaveRsvp(
  memberId: string,
  status: RsvpStatus
): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    if (!vault.conclave) return false;
    vault.conclave.rsvps[memberId] = status;
    writeLocalVault(vault);
    return true;
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(schema.conclave)
    .where(eq(schema.conclave.id, "next"))
    .limit(1);
  if (!existing) return false;

  const rsvps = safeJsonParse<Record<string, RsvpStatus>>(
    existing.rsvpsJson,
    {}
  );
  rsvps[memberId] = status;

  await db
    .update(schema.conclave)
    .set({ rsvpsJson: JSON.stringify(rsvps), updatedAt: new Date() })
    .where(eq(schema.conclave.id, "next"));
  return true;
}

export async function clearConclavePlan(): Promise<void> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.conclave = null;
    writeLocalVault(vault);
    return;
  }
  const db = await getReadyDb();
  await db.delete(schema.conclave).where(eq(schema.conclave.id, "next"));
}

// === PRE-CURRY PREDICTION MARKET ("BET THE LINE") ===
export async function upsertPrediction(input: {
  restaurantId: string;
  memberId: string;
  predictedScore: number;
  predictedPrice: number;
  predictedWipes: boolean;
  predictedZeroOverFour: boolean;
}): Promise<PredictionRecord> {
  const id = `${input.restaurantId}__${input.memberId}`;
  const now = new Date();
  const record: PredictionRecord = {
    id,
    restaurantId: input.restaurantId,
    memberId: input.memberId,
    predictedScore: input.predictedScore,
    predictedPrice: input.predictedPrice,
    predictedWipes: input.predictedWipes,
    predictedZeroOverFour: input.predictedZeroOverFour,
    updatedAt: now.toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const idx = vault.predictions.findIndex((p) => p.id === id);
    if (idx >= 0) vault.predictions[idx] = record;
    else vault.predictions.unshift(record);
    writeLocalVault(vault);
    return record;
  }

  const db = await getReadyDb();
  await db
    .insert(schema.predictions)
    .values({
      id,
      restaurantId: input.restaurantId,
      memberId: input.memberId,
      predictedScore: input.predictedScore,
      predictedPrice: input.predictedPrice,
      predictedWipes: input.predictedWipes,
      predictedZeroOverFour: input.predictedZeroOverFour,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.predictions.id,
      set: {
        predictedScore: input.predictedScore,
        predictedPrice: input.predictedPrice,
        predictedWipes: input.predictedWipes,
        predictedZeroOverFour: input.predictedZeroOverFour,
        updatedAt: now,
      },
    });
  return record;
}

// === THE CURRY TRIBUNAL (BALLOT CHALLENGES) ===
export async function flagBallotTribunal(input: {
  ballotId: string;
  restaurantId: string;
  accusedMemberId: string;
  flaggedByMemberId: string;
  reason: string;
}): Promise<TribunalRecord> {
  const initialVotes: Record<string, TribunalVote> = {
    [input.flaggedByMemberId]: "guilty",
  };
  const now = new Date();
  const record: TribunalRecord = {
    ballotId: input.ballotId,
    restaurantId: input.restaurantId,
    accusedMemberId: input.accusedMemberId,
    flaggedByMemberId: input.flaggedByMemberId,
    reason: input.reason.trim().slice(0, 220),
    votes: initialVotes,
    createdAt: now.toISOString(),
  };

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const idx = vault.tribunals.findIndex((t) => t.ballotId === input.ballotId);
    if (idx >= 0) vault.tribunals[idx] = record;
    else vault.tribunals.unshift(record);
    writeLocalVault(vault);
    return record;
  }

  const db = await getReadyDb();
  await db
    .insert(schema.tribunals)
    .values({
      ballotId: record.ballotId,
      restaurantId: record.restaurantId,
      accusedMemberId: record.accusedMemberId,
      flaggedByMemberId: record.flaggedByMemberId,
      reason: record.reason,
      votesJson: JSON.stringify(initialVotes),
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: schema.tribunals.ballotId,
      set: {
        flaggedByMemberId: record.flaggedByMemberId,
        reason: record.reason,
        votesJson: JSON.stringify(initialVotes),
      },
    });
  return record;
}

export async function voteTribunal(input: {
  ballotId: string;
  memberId: string;
  verdict: TribunalVote;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const tri = vault.tribunals.find((t) => t.ballotId === input.ballotId);
    if (!tri) return { ok: false, error: "Tribunal case not found" };
    if (tri.accusedMemberId === input.memberId) {
      return { ok: false, error: "The accused cannot vote on their own trial!" };
    }
    tri.votes[input.memberId] = input.verdict;
    writeLocalVault(vault);
    return { ok: true };
  }

  const db = await getReadyDb();
  const [existing] = await db
    .select()
    .from(schema.tribunals)
    .where(eq(schema.tribunals.ballotId, input.ballotId))
    .limit(1);
  if (!existing) return { ok: false, error: "Tribunal case not found" };
  if (existing.accusedMemberId === input.memberId) {
    return { ok: false, error: "The accused cannot vote on their own trial!" };
  }

  const votes = safeJsonParse<Record<string, TribunalVote>>(
    existing.votesJson,
    {}
  );
  votes[input.memberId] = input.verdict;

  await db
    .update(schema.tribunals)
    .set({ votesJson: JSON.stringify(votes) })
    .where(eq(schema.tribunals.ballotId, input.ballotId));
  return { ok: true };
}

export async function deleteTribunal(ballotId: string): Promise<void> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.tribunals = vault.tribunals.filter((t) => t.ballotId !== ballotId);
    writeLocalVault(vault);
    return;
  }
  const db = await getReadyDb();
  await db
    .delete(schema.tribunals)
    .where(eq(schema.tribunals.ballotId, ballotId));
}

// === LORE / SACRED TEXTS ===
export async function createLoreEntry(input: {
  quote: string;
  category: LoreEntryRecord["category"];
  triggerTag: LoreEntryRecord["triggerTag"];
  authorMemberId?: string | null;
}): Promise<LoreEntryRecord> {
  const entry: LoreEntryRecord = {
    id: `lore-${Date.now().toString(36)}`,
    quote: input.quote.trim(),
    category: input.category,
    triggerTag: input.triggerTag,
    authorMemberId: input.authorMemberId || null,
    enabled: true,
  };

  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    vault.lore.unshift(entry);
    writeLocalVault(vault);
    return entry;
  }

  const db = await getReadyDb();
  await db.insert(schema.loreEntries).values({
    id: entry.id,
    quote: entry.quote,
    category: entry.category,
    triggerTag: entry.triggerTag,
    authorMemberId: entry.authorMemberId,
    enabled: true,
  });

  return entry;
}

export async function updateLoreEntry(input: {
  id: string;
  quote?: string;
  category?: LoreEntryRecord["category"];
  triggerTag?: LoreEntryRecord["triggerTag"];
  enabled?: boolean;
}): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const item = vault.lore.find((l) => l.id === input.id);
    if (!item) return false;
    if (typeof input.quote === "string" && input.quote.trim()) {
      item.quote = input.quote.trim();
    }
    if (input.category) item.category = input.category;
    if (input.triggerTag) item.triggerTag = input.triggerTag;
    if (typeof input.enabled === "boolean") item.enabled = input.enabled;
    writeLocalVault(vault);
    return true;
  }

  const db = await getReadyDb();
  const updates: Partial<typeof schema.loreEntries.$inferInsert> = {};
  if (typeof input.quote === "string" && input.quote.trim()) {
    updates.quote = input.quote.trim();
  }
  if (input.category) updates.category = input.category;
  if (input.triggerTag) updates.triggerTag = input.triggerTag;
  if (typeof input.enabled === "boolean") updates.enabled = input.enabled;

  if (Object.keys(updates).length === 0) return true;
  const res = await db
    .update(schema.loreEntries)
    .set(updates)
    .where(eq(schema.loreEntries.id, input.id))
    .returning({ id: schema.loreEntries.id });
  return res.length > 0;
}

export async function deleteLoreEntry(id: string): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const idx = vault.lore.findIndex((l) => l.id === id);
    if (idx < 0) return false;
    vault.lore.splice(idx, 1);
    writeLocalVault(vault);
    return true;
  }

  const db = await getReadyDb();
  const res = await db
    .delete(schema.loreEntries)
    .where(eq(schema.loreEntries.id, id))
    .returning({ id: schema.loreEntries.id });
  return res.length > 0;
}
