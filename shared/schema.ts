import { sql, relations } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  boolean,
  integer,
  timestamp,
  pgEnum,
  uniqueIndex,
  index,
  real,
  jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

export const marketTypeEnum = pgEnum("market_type", [
  "spread",
  "total",
  "moneyline",
  "prop",
]);

export const visibilityEnum = pgEnum("visibility", [
  "public",
  "followers",
  "private",
]);

export const pickResultEnum = pgEnum("pick_result", [
  "pending",
  "win",
  "loss",
  "push",
]);

export const gameStatusEnum = pgEnum("game_status", [
  "scheduled",
  "live",
  "final",
]);

export const importSourceEnum = pgEnum("import_source", [
  "manual",
  "text_paste",
  "csv",
  "screenshot",
  "lifetime_import",
]);

export const users = pgTable("users", {
  id: varchar("id", { length: 64 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull().default(""),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  avatarUrl: text("avatar_url"),
  bio: text("bio").default(""),
  isPrivate: boolean("is_private").notNull().default(false),
  favoriteSports: text("favorite_sports")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  onboardingComplete: boolean("onboarding_complete").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const follows = pgTable(
  "follows",
  {
    id: varchar("id", { length: 64 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    followerId: varchar("follower_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: varchar("following_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("follows_unique_idx").on(table.followerId, table.followingId),
  ]
);

export const sports = pgTable("sports", {
  id: varchar("id", { length: 64 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
});

export const leagues = pgTable("leagues", {
  id: varchar("id", { length: 64 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  sportId: varchar("sport_id", { length: 64 })
    .notNull()
    .references(() => sports.id, { onDelete: "cascade" }),
  name: text("name").notNull().unique(),
});

export const games = pgTable(
  "games",
  {
    id: varchar("id", { length: 64 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    leagueId: varchar("league_id", { length: 64 })
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    homeTeam: text("home_team").notNull(),
    awayTeam: text("away_team").notNull(),
    startTime: timestamp("start_time").notNull(),
    status: gameStatusEnum("status").notNull().default("scheduled"),
    homeScore: integer("home_score"),
    awayScore: integer("away_score"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("games_league_start_idx").on(table.leagueId, table.startTime),
  ]
);

export const bets = pgTable(
  "bets",
  {
    id: varchar("id", { length: 64 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sportsbookId: varchar("sportsbook_id", { length: 64 })
      .references(() => sportsbooks.id),
    sport: text("sport"),
    league: text("league"),
    homeTeam: text("home_team"),
    awayTeam: text("away_team"),
    gameDate: timestamp("game_date"),
    marketType: text("market_type").notNull().default("moneyline"),
    selection: text("selection").notNull(),
    oddsAmerican: integer("odds_american").notNull(),
    stakeAmountCents: integer("stake_amount_cents"),
    profitCents: integer("profit_cents"),
    confidence: integer("confidence").notNull().default(3),
    visibility: visibilityEnum("visibility").notNull().default("public"),
    isHidden: boolean("is_hidden").notNull().default(false),
    result: pickResultEnum("result").notNull().default("pending"),
    importSource: importSourceEnum("import_source").notNull().default("manual"),
    rawImportData: text("raw_import_data"),
    settledAt: timestamp("settled_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("bets_user_created_idx").on(table.userId, table.createdAt),
    index("bets_visibility_idx").on(table.visibility),
  ]
);

export const picks = pgTable(
  "picks",
  {
    id: varchar("id", { length: 64 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    gameId: varchar("game_id", { length: 64 })
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    betId: varchar("bet_id", { length: 64 })
      .references(() => bets.id, { onDelete: "set null" }),
    marketType: marketTypeEnum("market_type").notNull(),
    selection: text("selection").notNull(),
    oddsAmerican: integer("odds_american").notNull(),
    confidence: integer("confidence").notNull().default(3),
    visibility: visibilityEnum("visibility").notNull().default("public"),
    isPaper: boolean("is_paper").notNull().default(true),
    isHidden: boolean("is_hidden").notNull().default(false),
    result: pickResultEnum("result").notNull().default("pending"),
    settledAt: timestamp("settled_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("picks_user_created_idx").on(table.userId, table.createdAt),
    index("picks_game_idx").on(table.gameId),
    index("picks_visibility_idx").on(table.visibility),
    index("picks_created_idx").on(table.createdAt),
  ]
);

export const tails = pgTable(
  "tails",
  {
    id: varchar("id", { length: 64 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pickId: varchar("pick_id", { length: 64 })
      .notNull()
      .references(() => picks.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("tails_unique_idx").on(table.userId, table.pickId),
  ]
);

export const sportsbooks = pgTable("sportsbooks", {
  id: varchar("id", { length: 64 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  deepLinkTemplate: text("deep_link_template").notNull(),
});

export const sportsbookConnections = pgTable(
  "sportsbook_connections",
  {
    id: varchar("id", { length: 64 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sportsbookId: varchar("sportsbook_id", { length: 64 })
      .notNull()
      .references(() => sportsbooks.id, { onDelete: "cascade" }),
    connectionType: text("connection_type").notNull().default("manual"),
    autoPost: boolean("auto_post").notNull().default(true),
    defaultVisibility: visibilityEnum("default_visibility").notNull().default("public"),
    defaultProtected: boolean("default_protected").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sportsbook_conn_unique_idx").on(table.userId, table.sportsbookId),
  ]
);

export const pickLinks = pgTable(
  "pick_links",
  {
    id: varchar("id", { length: 64 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    pickId: varchar("pick_id", { length: 64 })
      .notNull()
      .references(() => picks.id, { onDelete: "cascade" }),
    sportsbookId: varchar("sportsbook_id", { length: 64 })
      .notNull()
      .references(() => sportsbooks.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("pick_links_unique_idx").on(table.pickId, table.sportsbookId),
  ]
);

export const userStats = pgTable("user_stats", {
  userId: varchar("user_id", { length: 64 })
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  pushes: integer("pushes").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  roi: real("roi").notNull().default(0),
  streak: integer("streak").notNull().default(0),
  longestWinStreak: integer("longest_win_streak").notNull().default(0),
  netPnlCents: integer("net_pnl_cents").notNull().default(0),
  profitabilityPercent: real("profitability_percent").notNull().default(0),
  avgOdds: real("avg_odds").notNull().default(0),
  avgStakeCents: integer("avg_stake_cents").notNull().default(0),
  consistencyScore: real("consistency_score").notNull().default(0),
  totalBets: integer("total_bets").notNull().default(0),
  betsPerWeek: real("bets_per_week").notNull().default(0),
  pnlHistory: jsonb("pnl_history").notNull().default(sql`'[]'::jsonb`),
  weeklyPnl: jsonb("weekly_pnl").notNull().default(sql`'[]'::jsonb`),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const statPrivacySettings = pgTable("stat_privacy_settings", {
  userId: varchar("user_id", { length: 64 })
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  showWinRate: boolean("show_win_rate").notNull().default(true),
  showRoi: boolean("show_roi").notNull().default(true),
  showNetPnl: boolean("show_net_pnl").notNull().default(true),
  showCharts: boolean("show_charts").notNull().default(true),
  showVolume: boolean("show_volume").notNull().default(true),
  showBreakdown: boolean("show_breakdown").notNull().default(true),
  showAvgOdds: boolean("show_avg_odds").notNull().default(true),
  showAvgStake: boolean("show_avg_stake").notNull().default(true),
  excludeHiddenFromPublic: boolean("exclude_hidden_from_public").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  email: true,
  password: true,
  displayName: true,
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(20)
    .regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().email(),
  password: z.string().min(6),
  displayName: z.string().min(1).max(50),
});

export const createPickSchema = z.object({
  gameId: z.string(),
  marketType: z.enum(["spread", "total", "moneyline", "prop"]),
  selection: z.string().min(1),
  oddsAmerican: z.number().int(),
  confidence: z.number().int().min(1).max(5),
  visibility: z.enum(["public", "followers", "private"]).default("public"),
});

export const importBetSchema = z.object({
  sport: z.string().optional(),
  league: z.string().optional(),
  homeTeam: z.string().optional(),
  awayTeam: z.string().optional(),
  gameDate: z.string().optional(),
  marketType: z.string().default("moneyline"),
  selection: z.string().min(1),
  oddsAmerican: z.number().int(),
  stakeAmountCents: z.number().int().optional(),
  confidence: z.number().int().min(1).max(5).default(3),
  visibility: z.enum(["public", "followers", "private"]).default("public"),
  isHidden: z.boolean().default(false),
  result: z.enum(["pending", "win", "loss", "push"]).default("pending"),
  profitCents: z.number().int().optional(),
  importSource: z.enum(["manual", "text_paste", "csv", "screenshot", "lifetime_import"]).default("manual"),
  sportsbookId: z.string().optional(),
  rawImportData: z.string().optional(),
});

export const importBetsBulkSchema = z.object({
  bets: z.array(importBetSchema),
  importSource: z.enum(["manual", "text_paste", "csv", "screenshot", "lifetime_import"]).default("csv"),
});

export const updateStatPrivacySchema = z.object({
  showWinRate: z.boolean().optional(),
  showRoi: z.boolean().optional(),
  showNetPnl: z.boolean().optional(),
  showCharts: z.boolean().optional(),
  showVolume: z.boolean().optional(),
  showBreakdown: z.boolean().optional(),
  showAvgOdds: z.boolean().optional(),
  showAvgStake: z.boolean().optional(),
  excludeHiddenFromPublic: z.boolean().optional(),
});

export const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(50).optional(),
  bio: z.string().max(500).optional(),
  isPrivate: z.boolean().optional(),
  favoriteSports: z.array(z.string()).optional(),
  onboardingComplete: z.boolean().optional(),
});

export const settleGameSchema = z.object({
  homeScore: z.number().int().min(0),
  awayScore: z.number().int().min(0),
});

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Pick = typeof picks.$inferSelect;
export type Bet = typeof bets.$inferSelect;
export type Game = typeof games.$inferSelect;
export type Sport = typeof sports.$inferSelect;
export type League = typeof leagues.$inferSelect;
export type Follow = typeof follows.$inferSelect;
export type Tail = typeof tails.$inferSelect;
export type Sportsbook = typeof sportsbooks.$inferSelect;
export type SportsbookConnection = typeof sportsbookConnections.$inferSelect;
export type UserStat = typeof userStats.$inferSelect;
export type StatPrivacy = typeof statPrivacySettings.$inferSelect;
