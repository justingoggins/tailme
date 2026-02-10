import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "@shared/schema";
import { createSeededUser, createPick, followUser } from "./storage";
import { sql } from "drizzle-orm";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

async function seed() {
  console.log("Seeding database...");

  const existingSports = await db.select().from(schema.sports);
  if (existingSports.length > 0) {
    console.log("Database already seeded, skipping...");
    await pool.end();
    return;
  }

  const [football] = await db
    .insert(schema.sports)
    .values({ name: "Football" })
    .returning();
  const [basketball] = await db
    .insert(schema.sports)
    .values({ name: "Basketball" })
    .returning();

  const [nfl] = await db
    .insert(schema.leagues)
    .values({ name: "NFL", sportId: football.id })
    .returning();
  const [ncaaf] = await db
    .insert(schema.leagues)
    .values({ name: "NCAAF", sportId: football.id })
    .returning();
  const [nba] = await db
    .insert(schema.leagues)
    .values({ name: "NBA", sportId: basketball.id })
    .returning();
  const [ncaab] = await db
    .insert(schema.leagues)
    .values({ name: "NCAAB", sportId: basketball.id })
    .returning();

  console.log("Sports and leagues created");

  const now = new Date();
  const gameData = [
    { leagueId: nfl.id, homeTeam: "Kansas City Chiefs", awayTeam: "Buffalo Bills", daysFromNow: 1 },
    { leagueId: nfl.id, homeTeam: "Philadelphia Eagles", awayTeam: "Dallas Cowboys", daysFromNow: 2 },
    { leagueId: nfl.id, homeTeam: "San Francisco 49ers", awayTeam: "Detroit Lions", daysFromNow: 3 },
    { leagueId: nfl.id, homeTeam: "Baltimore Ravens", awayTeam: "Cincinnati Bengals", daysFromNow: 4 },
    { leagueId: nfl.id, homeTeam: "Miami Dolphins", awayTeam: "New York Jets", daysFromNow: 5 },
    { leagueId: nfl.id, homeTeam: "Green Bay Packers", awayTeam: "Minnesota Vikings", daysFromNow: 7 },
    { leagueId: nfl.id, homeTeam: "Los Angeles Rams", awayTeam: "Seattle Seahawks", daysFromNow: 8 },
    { leagueId: nfl.id, homeTeam: "Denver Broncos", awayTeam: "Las Vegas Raiders", daysFromNow: 10 },
    { leagueId: ncaaf.id, homeTeam: "Alabama Crimson Tide", awayTeam: "Georgia Bulldogs", daysFromNow: 2 },
    { leagueId: ncaaf.id, homeTeam: "Ohio State Buckeyes", awayTeam: "Michigan Wolverines", daysFromNow: 3 },
    { leagueId: ncaaf.id, homeTeam: "Texas Longhorns", awayTeam: "Oklahoma Sooners", daysFromNow: 5 },
    { leagueId: ncaaf.id, homeTeam: "USC Trojans", awayTeam: "Oregon Ducks", daysFromNow: 7 },
    { leagueId: ncaaf.id, homeTeam: "Clemson Tigers", awayTeam: "Florida State Seminoles", daysFromNow: 9 },
    { leagueId: nba.id, homeTeam: "Boston Celtics", awayTeam: "Milwaukee Bucks", daysFromNow: 1 },
    { leagueId: nba.id, homeTeam: "Denver Nuggets", awayTeam: "Phoenix Suns", daysFromNow: 1 },
    { leagueId: nba.id, homeTeam: "Los Angeles Lakers", awayTeam: "Golden State Warriors", daysFromNow: 2 },
    { leagueId: nba.id, homeTeam: "Miami Heat", awayTeam: "New York Knicks", daysFromNow: 3 },
    { leagueId: nba.id, homeTeam: "Philadelphia 76ers", awayTeam: "Brooklyn Nets", daysFromNow: 4 },
    { leagueId: nba.id, homeTeam: "Dallas Mavericks", awayTeam: "Oklahoma City Thunder", daysFromNow: 5 },
    { leagueId: nba.id, homeTeam: "Cleveland Cavaliers", awayTeam: "Indiana Pacers", daysFromNow: 6 },
    { leagueId: nba.id, homeTeam: "Minnesota Timberwolves", awayTeam: "Sacramento Kings", daysFromNow: 8 },
    { leagueId: nba.id, homeTeam: "Memphis Grizzlies", awayTeam: "New Orleans Pelicans", daysFromNow: 10 },
    { leagueId: ncaab.id, homeTeam: "Duke Blue Devils", awayTeam: "North Carolina Tar Heels", daysFromNow: 2 },
    { leagueId: ncaab.id, homeTeam: "Kansas Jayhawks", awayTeam: "Kentucky Wildcats", daysFromNow: 3 },
    { leagueId: ncaab.id, homeTeam: "UConn Huskies", awayTeam: "Villanova Wildcats", daysFromNow: 5 },
    { leagueId: ncaab.id, homeTeam: "Gonzaga Bulldogs", awayTeam: "Purdue Boilermakers", daysFromNow: 7 },
    { leagueId: ncaab.id, homeTeam: "Arizona Wildcats", awayTeam: "UCLA Bruins", daysFromNow: 9 },
    { leagueId: ncaab.id, homeTeam: "Houston Cougars", awayTeam: "Baylor Bears", daysFromNow: 11 },
    { leagueId: ncaab.id, homeTeam: "Michigan State Spartans", awayTeam: "Iowa Hawkeyes", daysFromNow: 13 },
    { leagueId: nba.id, homeTeam: "Toronto Raptors", awayTeam: "Chicago Bulls", daysFromNow: 12 },
  ];

  const insertedGames = [];
  for (const g of gameData) {
    const startTime = new Date(now);
    startTime.setDate(startTime.getDate() + g.daysFromNow);
    startTime.setHours(19, 0, 0, 0);
    const [game] = await db
      .insert(schema.games)
      .values({
        leagueId: g.leagueId,
        homeTeam: g.homeTeam,
        awayTeam: g.awayTeam,
        startTime,
      })
      .returning();
    insertedGames.push(game);
  }
  console.log(`${insertedGames.length} games created`);

  const analysts = [
    { username: "sharpside", displayName: "Sharp Side", email: "sharp@tailme.app", bio: "Former oddsmaker. NFL & NBA specialist. Data-driven approach.", avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=SS&backgroundColor=0ea5e9" },
    { username: "locksmith", displayName: "The Locksmith", email: "locksmith@tailme.app", bio: "Finding locks since 2018. NCAAF guru. 62% lifetime.", avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=TL&backgroundColor=8b5cf6" },
    { username: "propqueen", displayName: "Prop Queen", email: "prop@tailme.app", bio: "Player props are my playground. NBA & NFL props daily.", avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=PQ&backgroundColor=ec4899" },
    { username: "ml_master", displayName: "ML Master", email: "ml@tailme.app", bio: "Moneyline specialist. Underdogs win more than you think.", avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=MM&backgroundColor=f97316" },
    { username: "totals_guru", displayName: "Totals Guru", email: "totals@tailme.app", bio: "Over/under expert. Weather, pace, trends - I track it all.", avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=TG&backgroundColor=22c55e" },
    { username: "college_picks", displayName: "College Picks", email: "college@tailme.app", bio: "NCAAF & NCAAB deep dives. Small market edge hunter.", avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=CP&backgroundColor=eab308" },
    { username: "westcoast_wiz", displayName: "West Coast Wiz", email: "west@tailme.app", bio: "Late night games are my bread and butter. PAC-12 + NBA West.", avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=WW&backgroundColor=14b8a6" },
    { username: "the_contrarian", displayName: "The Contrarian", email: "contrarian@tailme.app", bio: "Fading the public since day one. Positive ROI every season.", avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=TC&backgroundColor=f43f5e" },
  ];

  const createdAnalysts = [];
  for (const a of analysts) {
    const user = await createSeededUser({ ...a, password: "analyst123" });
    createdAnalysts.push(user);
  }
  console.log("8 analyst users created");

  for (let i = 0; i < createdAnalysts.length; i++) {
    for (let j = i + 1; j < createdAnalysts.length && j < i + 3; j++) {
      await followUser(createdAnalysts[i].id, createdAnalysts[j].id);
    }
  }

  const pickTemplates = [
    { marketType: "moneyline" as const, odds: [-150, +130, -110, +200, -200, +150, -120, +180] },
    { marketType: "spread" as const, odds: [-110, -110, -105, -115, -110, -110, -110, -110] },
    { marketType: "total" as const, odds: [-110, -110, -115, -105, -110, -110, -110, -110] },
    { marketType: "prop" as const, odds: [-120, +100, -110, +130, -105, +110, -115, +140] },
  ];

  let pickCount = 0;
  for (let i = 0; i < createdAnalysts.length; i++) {
    const analyst = createdAnalysts[i];
    const numPicks = 3 + Math.floor(Math.random() * 3);

    for (let j = 0; j < numPicks; j++) {
      const game = insertedGames[Math.floor(Math.random() * insertedGames.length)];
      const template = pickTemplates[j % pickTemplates.length];
      let selection: string;

      if (template.marketType === "moneyline") {
        selection = Math.random() > 0.5 ? game.homeTeam : game.awayTeam;
      } else if (template.marketType === "spread") {
        const spread = (Math.floor(Math.random() * 14) - 7) + 0.5;
        const team = Math.random() > 0.5 ? game.homeTeam : game.awayTeam;
        selection = `${team} ${spread > 0 ? "+" : ""}${spread}`;
      } else if (template.marketType === "total") {
        const total = 40 + Math.floor(Math.random() * 20);
        selection = `${Math.random() > 0.5 ? "Over" : "Under"} ${total}.5`;
      } else {
        const props = [
          `${game.homeTeam} first to score`,
          `${game.awayTeam} 1H winner`,
          `First basket scorer`,
          `Total TDs over 4.5`,
        ];
        selection = props[Math.floor(Math.random() * props.length)];
      }

      await createPick({
        userId: analyst.id,
        gameId: game.id,
        marketType: template.marketType,
        selection,
        oddsAmerican: template.odds[i % template.odds.length],
        confidence: 1 + Math.floor(Math.random() * 5),
        visibility: "public",
      });
      pickCount++;
    }
  }
  console.log(`${pickCount} picks created`);

  await db.insert(schema.sportsbooks).values([
    { name: "DraftKings", slug: "draftkings", deepLinkTemplate: "https://sportsbook.draftkings.com/" },
    { name: "FanDuel", slug: "fanduel", deepLinkTemplate: "https://sportsbook.fanduel.com/" },
    { name: "BetMGM", slug: "betmgm", deepLinkTemplate: "https://sports.betmgm.com/" },
    { name: "Caesars", slug: "caesars", deepLinkTemplate: "https://www.caesars.com/sportsbook-and-casino/" },
    { name: "ESPN BET", slug: "espnbet", deepLinkTemplate: "https://espnbet.com/" },
  ]);
  console.log("5 sportsbooks created");

  const adminUser = await createSeededUser({
    username: "admin",
    displayName: "TailMe Admin",
    email: "admin@tailme.app",
    password: "admin123",
    bio: "Official TailMe admin account",
    isAdmin: true,
    avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=TA&backgroundColor=6366f1",
  });
  console.log("Admin user created (email: admin@tailme.app, pw: admin123)");

  console.log("Seeding complete!");
  await pool.end();
}

seed().catch((e) => {
  console.error("Seed error:", e);
  process.exit(1);
});
