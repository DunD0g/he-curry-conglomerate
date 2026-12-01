import {
  pgTable,
  text,
  doublePrecision,
  boolean,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const members = pgTable("members", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  nickname: text("nickname").notNull(),
  avatarEmoji: text("avatar_emoji").notNull(),
  isWoody: boolean("is_woody").default(false).notNull(),
  accentColor: text("accent_color").notNull(),
  pinHash: text("pin_hash"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const restaurants = pgTable("restaurants", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  area: text("area").notNull(),
  postcode: text("postcode").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  status: text("status").notNull().default("queued"), // "visited" | "queued"
  visitDate: text("visit_date"),
  isByob: boolean("is_byob").default(false).notNull(),
  signatureDish: text("signature_dish"),
  triviaFact: text("trivia_fact"),
  nominatedById: text("nominated_by_id").references(() => members.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ballots = pgTable(
  "ballots",
  {
    id: text("id").primaryKey(),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    ambience: doublePrecision("ambience").notNull(),
    price: doublePrecision("price").notNull(),
    pricePerPerson: doublePrecision("price_per_person"),
    priceManualOverride: boolean("price_manual_override")
      .default(false)
      .notNull(),
    service: doublePrecision("service").notNull(),
    starters: doublePrecision("starters").notNull(),
    mains: doublePrecision("mains").notNull(),
    popadoms: doublePrecision("popadoms").notNull(),
    afterCare: doublePrecision("after_care").notNull(),
    hotWipesProvided: boolean("hot_wipes_provided"),
    mintsProvided: boolean("mints_provided").default(false).notNull(),
    afterCareNote: text("after_care_note"),
    drinks: doublePrecision("drinks").notNull(),
    zeroBeerPrice: doublePrecision("zero_beer_price"),
    gingerBeerStatus: text("ginger_beer_status").default("untested"),
    drinksNote: text("drinks_note"),
    overallNotes: text("overall_notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("ballots_restaurant_member_idx").on(
      table.restaurantId,
      table.memberId
    ),
  ]
);

export const upvotes = pgTable(
  "upvotes",
  {
    id: text("id").primaryKey(),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("upvotes_restaurant_member_idx").on(
      table.restaurantId,
      table.memberId
    ),
  ]
);

// Each of the 5 Council members holds ONE active Boost Bar™ token (+3 queue weight!)
export const boosts = pgTable("boosts", {
  memberId: text("member_id")
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const loreEntries = pgTable("lore_entries", {
  id: text("id").primaryKey(),
  quote: text("quote").notNull(),
  category: text("category").notNull().default("toast"),
  triggerTag: text("trigger_tag").notNull().default("general"),
  authorMemberId: text("author_member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  enabled: boolean("enabled").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
