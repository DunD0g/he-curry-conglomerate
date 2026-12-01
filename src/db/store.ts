import crypto from "crypto";
import fs from "fs";
import path from "path";
import { and, desc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, schema } from "./index";
import {
  SEED_BALLOTS,
  SEED_LORE,
  SEED_MEMBERS,
  SEED_RESTAURANTS,
  SEED_UPVOTES,
} from "./seed-data";
import { computeRestaurantStats } from "@/lib/scoring";
import type {
  AppBootstrapPayload,
  BallotRecord,
  LoreEntryRecord,
  MemberPublic,
  RestaurantRecord,
  RestaurantWithStats,
} from "@/types";

export function hashPin(pin: string): string {
  return crypto
    .createHash("sha256")
    .update(`curry-conglomerate-v1::${pin}`)
    .digest("hex");
}

interface LocalVaultData {
  members: Array<
    MemberPublic & {
      pinHash: string | null;
    }
  >;
  restaurants: RestaurantRecord[];
  ballots: BallotRecord[];
  upvotes: Array<{ id: string; restaurantId: string; memberId: string }>;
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
    return JSON.parse(raw) as LocalVaultData;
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
    // Ignore write failure on read-only serverless FS if ever reached without DATABASE_URL
  }
}

function assembleBootstrap(
  storageMode: "neon-postgres" | "local-vault",
  members: MemberPublic[],
  restaurants: RestaurantRecord[],
  ballots: BallotRecord[],
  upvotes: Array<{ restaurantId: string; memberId: string }>,
  lore: LoreEntryRecord[]
): AppBootstrapPayload {
  const ballotsByRest = new Map<string, BallotRecord[]>();
  for (const b of ballots) {
    const list = ballotsByRest.get(b.restaurantId) ?? [];
    list.push(b);
    ballotsByRest.set(b.restaurantId, list);
  }

  const upvotesByRest = new Map<string, string[]>();
  for (const u of upvotes) {
    const list = upvotesByRest.get(u.restaurantId) ?? [];
    list.push(u.memberId);
    upvotesByRest.set(u.restaurantId, list);
  }

  const enriched: RestaurantWithStats[] = restaurants.map((r) => {
    const rBallots = ballotsByRest.get(r.id) ?? [];
    const rUpvotes = upvotesByRest.get(r.id) ?? [];
    return {
      ...r,
      ballots: rBallots,
      upvoteMemberIds: rUpvotes,
      upvoteCount: rUpvotes.length,
      stats: computeRestaurantStats(rBallots, members),
    };
  });

  return {
    storageMode,
    members,
    restaurants: enriched,
    lore,
  };
}

export async function getBootstrapData(): Promise<AppBootstrapPayload> {
  if (!isDatabaseConfigured()) {
    const vault = readLocalVault();
    const publicMembers: MemberPublic[] = vault.members.map((m) => ({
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
      vault.lore
    );
  }

  const db = getDb();
  const [memberRows, restRows, ballotRows, upvoteRows, loreRows] =
    await Promise.all([
      db.select().from(schema.members),
      db
        .select()
        .from(schema.restaurants)
        .orderBy(desc(schema.restaurants.createdAt)),
      db.select().from(schema.ballots),
      db.select().from(schema.upvotes),
      db
        .select()
        .from(schema.loreEntries)
        .orderBy(desc(schema.loreEntries.createdAt)),
    ]);

  // Preserve canonical 5-seat order
  const seatOrder = new Map(SEED_MEMBERS.map((m, idx) => [m.id, idx]));
  const publicMembers: MemberPublic[] = memberRows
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

  const db = getDb();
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
  pin?: string | null; // null clears PIN, 4-digit string sets PIN, undefined leaves unchanged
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
        return { ok: false, error: "Current PIN required to change or remove lock" };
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

  const db = getDb();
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

  const db = getDb();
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
    writeLocalVault(vault);
    return true;
  }

  const db = getDb();
  const updated = await db
    .update(schema.restaurants)
    .set({ status: "visited", visitDate: dateStr })
    .where(eq(schema.restaurants.id, restaurantId))
    .returning({ id: schema.restaurants.id });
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

  const db = getDb();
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
    // Ensure restaurant is marked visited
    const rest = vault.restaurants.find((r) => r.id === input.restaurantId);
    if (rest && rest.status !== "visited") {
      rest.status = "visited";
      rest.visitDate = rest.visitDate || now.toISOString().slice(0, 10);
    }
    writeLocalVault(vault);
    return record;
  }

  const db = getDb();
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
    .set({
      status: "visited",
    })
    .where(eq(schema.restaurants.id, input.restaurantId));

  return record;
}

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

  const db = getDb();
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

  const db = getDb();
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

  const db = getDb();
  const res = await db
    .delete(schema.loreEntries)
    .where(eq(schema.loreEntries.id, id))
    .returning({ id: schema.loreEntries.id });
  return res.length > 0;
}
