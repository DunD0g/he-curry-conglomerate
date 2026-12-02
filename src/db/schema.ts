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
  status: text("status").notNull().default("queued"),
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

export const boosts = pgTable("boosts", {
  memberId: text("member_id")
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const comments = pgTable("comments", {
  id: text("id").primaryKey(),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  memberId: text("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  reactionsJson: text("reactions_json").notNull().default("{}"), // JSON map: emoji -> memberId[]
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const photos = pgTable("photos", {
  id: text("id").primaryKey(),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  memberId: text("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  dataUrl: text("data_url").notNull(),
  caption: text("caption"),
  kind: text("kind").notNull().default("group"), // "group" | "food" | "evidence"
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const dishes = pgTable("dishes", {
  id: text("id").primaryKey(),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  memberId: text("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  dishName: text("dish_name").notNull(),
  verdict: text("verdict").notNull().default("must_order"), // "must_order" | "solid" | "skip"
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Single-row active Next Curry Night Planner + 5-seat RSVP JSON
export const conclave = pgTable("conclave", {
  id: text("id").primaryKey(), // "next"
  restaurantId: text("restaurant_id").references(() => restaurants.id, {
    onDelete: "set null",
  }),
  eventDate: text("event_date").notNull(), // YYYY-MM-DD
  eventTime: text("event_time").notNull().default("19:30"),
  preDrinksNote: text("pre_drinks_note"),
  rsvpsJson: text("rsvps_json").notNull().default("{}"), // JSON map: memberId -> "in" | "maybe" | "out"
  venueVotesJson: text("venue_votes_json").notNull().default("{}"), // JSON map: memberId -> restaurantId
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Pre-Curry Prediction Market ("Bet the Line")
export const predictions = pgTable(
  "predictions",
  {
    id: text("id").primaryKey(), // `${restaurantId}__${memberId}`
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    predictedScore: doublePrecision("predicted_score").notNull(),
    predictedPrice: doublePrecision("predicted_price").notNull(),
    predictedWipes: boolean("predicted_wipes").notNull().default(true),
    predictedZeroOverFour: boolean("predicted_zero_over_four")
      .notNull()
      .default(true),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("predictions_restaurant_member_idx").on(
      table.restaurantId,
      table.memberId
    ),
  ]
);

// "The Curry Tribunal" — Challenge a teammate's dodgy ballot
export const tribunals = pgTable("tribunals", {
  ballotId: text("ballot_id")
    .primaryKey()
    .references(() => ballots.id, { onDelete: "cascade" }),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  accusedMemberId: text("accused_member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  flaggedByMemberId: text("flagged_by_member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  votesJson: text("votes_json").notNull().default("{}"), // JSON map: memberId -> "guilty" | "fair"
  createdAt: timestamp("created_at").defaultNow().notNull(),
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
