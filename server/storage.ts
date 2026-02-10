import { db } from "./db";
import {
  users,
  follows,
  sports,
  leagues,
  games,
  picks,
  tails,
  sportsbooks,
  userStats,
  bets,
  sportsbookConnections,
  statPrivacySettings,
  type User,
  type Pick,
  type Game,
  type Sport,
  type League,
  type Tail,
  type Sportsbook,
  type UserStat,
  type Bet,
  type SportsbookConnection,
  type StatPrivacy,
} from "@shared/schema";
import { eq, and, desc, sql, inArray, or, ne, asc, gt, lt, ilike } from "drizzle-orm";
import bcrypt from "bcryptjs";

export async function createUser(data: {
  username: string;
  email: string;
  password: string;
  displayName: string;
}): Promise<User> {
  const hashedPassword = await bcrypt.hash(data.password, 10);
  const [user] = await db
    .insert(users)
    .values({
      username: data.username,
      email: data.email,
      password: hashedPassword,
      displayName: data.displayName,
    })
    .returning();
  await db.insert(userStats).values({ userId: user.id });
  return user;
}

export async function createSeededUser(data: {
  username: string;
  email: string;
  password: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  isAdmin?: boolean;
}): Promise<User> {
  const hashedPassword = await bcrypt.hash(data.password, 10);
  const [user] = await db
    .insert(users)
    .values({
      username: data.username,
      email: data.email,
      password: hashedPassword,
      displayName: data.displayName,
      avatarUrl: data.avatarUrl,
      bio: data.bio || "",
      isAdmin: data.isAdmin || false,
      onboardingComplete: true,
      favoriteSports: ["Football", "Basketball"],
    })
    .returning();
  await db.insert(userStats).values({ userId: user.id });
  return user;
}

export async function getUserById(id: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user;
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user;
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.username, username));
  return user;
}

export async function verifyPassword(user: User, password: string): Promise<boolean> {
  return bcrypt.compare(password, user.password);
}

export async function updateUser(
  userId: string,
  data: Partial<{
    displayName: string;
    bio: string;
    isPrivate: boolean;
    favoriteSports: string[];
    onboardingComplete: boolean;
    avatarUrl: string;
  }>
): Promise<User> {
  const [user] = await db
    .update(users)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();
  return user;
}

export async function followUser(followerId: string, followingId: string) {
  await db
    .insert(follows)
    .values({ followerId, followingId })
    .onConflictDoNothing();
}

export async function unfollowUser(followerId: string, followingId: string) {
  await db
    .delete(follows)
    .where(
      and(eq(follows.followerId, followerId), eq(follows.followingId, followingId))
    );
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  const [result] = await db
    .select()
    .from(follows)
    .where(
      and(eq(follows.followerId, followerId), eq(follows.followingId, followingId))
    );
  return !!result;
}

export async function getFollowers(userId: string) {
  const result = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      isPrivate: users.isPrivate,
    })
    .from(follows)
    .innerJoin(users, eq(follows.followerId, users.id))
    .where(eq(follows.followingId, userId));
  return result;
}

export async function getFollowing(userId: string) {
  const result = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      isPrivate: users.isPrivate,
    })
    .from(follows)
    .innerJoin(users, eq(follows.followingId, users.id))
    .where(eq(follows.followerId, userId));
  return result;
}

export async function getFollowerCount(userId: string): Promise<number> {
  const [result] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(follows)
    .where(eq(follows.followingId, userId));
  return result.count;
}

export async function getFollowingCount(userId: string): Promise<number> {
  const [result] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(follows)
    .where(eq(follows.followerId, userId));
  return result.count;
}

export async function getSports(): Promise<Sport[]> {
  return db.select().from(sports).orderBy(asc(sports.name));
}

export async function getLeagues(): Promise<League[]> {
  return db.select().from(leagues).orderBy(asc(leagues.name));
}

export async function getLeaguesBySport(sportId: string): Promise<League[]> {
  return db.select().from(leagues).where(eq(leagues.sportId, sportId));
}

export async function getGames(leagueId?: string): Promise<Game[]> {
  if (leagueId) {
    return db
      .select()
      .from(games)
      .where(eq(games.leagueId, leagueId))
      .orderBy(asc(games.startTime));
  }
  return db.select().from(games).orderBy(asc(games.startTime));
}

export async function getUpcomingGames(leagueId?: string): Promise<Game[]> {
  const now = new Date();
  if (leagueId) {
    return db
      .select()
      .from(games)
      .where(and(eq(games.leagueId, leagueId), gt(games.startTime, now)))
      .orderBy(asc(games.startTime));
  }
  return db
    .select()
    .from(games)
    .where(gt(games.startTime, now))
    .orderBy(asc(games.startTime));
}

export async function getGameById(id: string): Promise<Game | undefined> {
  const [game] = await db.select().from(games).where(eq(games.id, id));
  return game;
}

export async function createPick(data: {
  userId: string;
  gameId: string;
  marketType: "spread" | "total" | "moneyline" | "prop";
  selection: string;
  oddsAmerican: number;
  confidence: number;
  visibility: "public" | "followers" | "private";
}): Promise<Pick> {
  const [pick] = await db.insert(picks).values(data).returning();
  return pick;
}

export async function getPickById(id: string) {
  const [pick] = await db
    .select()
    .from(picks)
    .where(eq(picks.id, id));
  return pick;
}

export async function getPickWithDetails(pickId: string) {
  const [result] = await db
    .select({
      pick: picks,
      user: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        isPrivate: users.isPrivate,
      },
      game: games,
      league: {
        id: leagues.id,
        name: leagues.name,
      },
    })
    .from(picks)
    .innerJoin(users, eq(picks.userId, users.id))
    .innerJoin(games, eq(picks.gameId, games.id))
    .innerJoin(leagues, eq(games.leagueId, leagues.id))
    .where(eq(picks.id, pickId));
  return result;
}

export async function getFeedPicks(
  userId: string,
  limit: number = 20,
  offset: number = 0
) {
  const followedUsers = db
    .select({ id: follows.followingId })
    .from(follows)
    .where(eq(follows.followerId, userId));

  const result = await db
    .select({
      pick: picks,
      user: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        isPrivate: users.isPrivate,
      },
      game: games,
      league: {
        id: leagues.id,
        name: leagues.name,
      },
    })
    .from(picks)
    .innerJoin(users, eq(picks.userId, users.id))
    .innerJoin(games, eq(picks.gameId, games.id))
    .innerJoin(leagues, eq(games.leagueId, leagues.id))
    .where(
      and(
        or(
          inArray(picks.userId, followedUsers),
          eq(picks.userId, userId)
        ),
        or(
          eq(picks.visibility, "public"),
          eq(picks.visibility, "followers")
        )
      )
    )
    .orderBy(desc(picks.createdAt))
    .limit(limit)
    .offset(offset);

  return result;
}

export async function getDiscoverPicks(
  userId: string,
  limit: number = 20,
  offset: number = 0
) {
  const result = await db
    .select({
      pick: picks,
      user: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        isPrivate: users.isPrivate,
      },
      game: games,
      league: {
        id: leagues.id,
        name: leagues.name,
      },
    })
    .from(picks)
    .innerJoin(users, eq(picks.userId, users.id))
    .innerJoin(games, eq(picks.gameId, games.id))
    .innerJoin(leagues, eq(games.leagueId, leagues.id))
    .where(
      and(
        eq(picks.visibility, "public"),
        ne(picks.userId, userId)
      )
    )
    .orderBy(desc(picks.createdAt))
    .limit(limit)
    .offset(offset);

  return result;
}

export async function getUserPicks(
  targetUserId: string,
  viewerUserId: string | null,
  limit: number = 20,
  offset: number = 0
) {
  const conditions = [eq(picks.userId, targetUserId)];

  if (viewerUserId && viewerUserId !== targetUserId) {
    const following = await isFollowing(viewerUserId, targetUserId);
    if (following) {
      conditions.push(
        or(eq(picks.visibility, "public"), eq(picks.visibility, "followers"))!
      );
    } else {
      conditions.push(eq(picks.visibility, "public"));
    }
  } else if (!viewerUserId) {
    conditions.push(eq(picks.visibility, "public"));
  }

  return db
    .select({
      pick: picks,
      user: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        isPrivate: users.isPrivate,
      },
      game: games,
      league: {
        id: leagues.id,
        name: leagues.name,
      },
    })
    .from(picks)
    .innerJoin(users, eq(picks.userId, users.id))
    .innerJoin(games, eq(picks.gameId, games.id))
    .innerJoin(leagues, eq(games.leagueId, leagues.id))
    .where(and(...conditions))
    .orderBy(desc(picks.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function tailPick(userId: string, pickId: string) {
  await db.insert(tails).values({ userId, pickId }).onConflictDoNothing();
}

export async function untailPick(userId: string, pickId: string) {
  await db
    .delete(tails)
    .where(and(eq(tails.userId, userId), eq(tails.pickId, pickId)));
}

export async function isTailed(userId: string, pickId: string): Promise<boolean> {
  const [result] = await db
    .select()
    .from(tails)
    .where(and(eq(tails.userId, userId), eq(tails.pickId, pickId)));
  return !!result;
}

export async function getTailedPicks(
  userId: string,
  settled: boolean = false,
  limit: number = 20,
  offset: number = 0
) {
  const conditions = [eq(tails.userId, userId)];
  if (settled) {
    conditions.push(ne(picks.result, "pending"));
  } else {
    conditions.push(eq(picks.result, "pending"));
  }

  return db
    .select({
      tail: tails,
      pick: picks,
      user: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        isPrivate: users.isPrivate,
      },
      game: games,
      league: {
        id: leagues.id,
        name: leagues.name,
      },
    })
    .from(tails)
    .innerJoin(picks, eq(tails.pickId, picks.id))
    .innerJoin(users, eq(picks.userId, users.id))
    .innerJoin(games, eq(picks.gameId, games.id))
    .innerJoin(leagues, eq(games.leagueId, leagues.id))
    .where(and(...conditions))
    .orderBy(desc(tails.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function getTailCount(pickId: string): Promise<number> {
  const [result] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tails)
    .where(eq(tails.pickId, pickId));
  return result.count;
}

export async function getUserStats(userId: string): Promise<UserStat | undefined> {
  const [stat] = await db
    .select()
    .from(userStats)
    .where(eq(userStats.userId, userId));
  return stat;
}

export async function settleGame(gameId: string, homeScore: number, awayScore: number) {
  await db
    .update(games)
    .set({
      status: "final",
      homeScore,
      awayScore,
      updatedAt: new Date(),
    })
    .where(eq(games.id, gameId));

  const game = await getGameById(gameId);
  if (!game) return;

  const gamePicks = await db
    .select()
    .from(picks)
    .where(and(eq(picks.gameId, gameId), eq(picks.result, "pending")));

  for (const pick of gamePicks) {
    let result: "win" | "loss" | "push" = "push";

    if (pick.marketType === "moneyline") {
      const homeWon = homeScore > awayScore;
      const awayWon = awayScore > homeScore;
      const selLower = pick.selection.toLowerCase();
      const homeLower = game.homeTeam.toLowerCase();
      const awayLower = game.awayTeam.toLowerCase();

      if (homeScore === awayScore) {
        result = "push";
      } else if (selLower.includes(homeLower) || selLower === "home") {
        result = homeWon ? "win" : "loss";
      } else if (selLower.includes(awayLower) || selLower === "away") {
        result = awayWon ? "win" : "loss";
      }
    } else if (pick.marketType === "spread") {
      const spreadMatch = pick.selection.match(/([-+]?\d+\.?\d*)/);
      if (spreadMatch) {
        const spread = parseFloat(spreadMatch[1]);
        const selLower = pick.selection.toLowerCase();
        const homeLower = game.homeTeam.toLowerCase();
        let margin: number;

        if (selLower.includes(homeLower) || selLower.startsWith("home")) {
          margin = homeScore + spread - awayScore;
        } else {
          margin = awayScore + spread - homeScore;
        }

        if (margin > 0) result = "win";
        else if (margin < 0) result = "loss";
        else result = "push";
      }
    } else if (pick.marketType === "total") {
      const totalMatch = pick.selection.match(/(over|under)\s*([\d.]+)/i);
      if (totalMatch) {
        const overUnder = totalMatch[1].toLowerCase();
        const line = parseFloat(totalMatch[2]);
        const total = homeScore + awayScore;

        if (overUnder === "over") {
          if (total > line) result = "win";
          else if (total < line) result = "loss";
          else result = "push";
        } else {
          if (total < line) result = "win";
          else if (total > line) result = "loss";
          else result = "push";
        }
      }
    } else {
      result = "push";
    }

    await db
      .update(picks)
      .set({ result, settledAt: new Date(), updatedAt: new Date() })
      .where(eq(picks.id, pick.id));
  }

  const affectedUserIds = [...new Set(gamePicks.map((p) => p.userId))];
  for (const uid of affectedUserIds) {
    await recalcUserStats(uid);
  }
}

export async function recalcUserStats(userId: string) {
  const userPicks = await db
    .select()
    .from(picks)
    .where(and(eq(picks.userId, userId), ne(picks.result, "pending")));

  const userBetsAll = await db
    .select()
    .from(bets)
    .where(and(eq(bets.userId, userId), ne(bets.result, "pending")));

  let wins = 0, losses = 0, pushes = 0;
  for (const p of userPicks) {
    if (p.result === "win") wins++;
    else if (p.result === "loss") losses++;
    else pushes++;
  }
  for (const b of userBetsAll) {
  }

  const standaloneBets = userBetsAll;
  let betWins = 0, betLosses = 0, betPushes = 0;
  for (const b of standaloneBets) {
    if (b.result === "win") betWins++;
    else if (b.result === "loss") betLosses++;
    else betPushes++;
  }

  const total = wins + losses;
  const winRate = total > 0 ? wins / total : 0;

  let roi = 0;
  for (const p of userPicks) {
    if (p.result === "win") {
      if (p.oddsAmerican > 0) roi += p.oddsAmerican / 100;
      else roi += 100 / Math.abs(p.oddsAmerican);
    } else if (p.result === "loss") {
      roi -= 1;
    }
  }
  roi = total > 0 ? (roi / total) * 100 : 0;

  let streak = 0;
  const sorted = userPicks
    .filter((p) => p.result === "win" || p.result === "loss")
    .sort((a, b) => (b.settledAt?.getTime() || 0) - (a.settledAt?.getTime() || 0));

  if (sorted.length > 0) {
    const firstResult = sorted[0].result;
    for (const p of sorted) {
      if (p.result === firstResult) {
        streak += firstResult === "win" ? 1 : -1;
      } else break;
    }
  }

  let longestWinStreak = 0;
  let currentWinStreak = 0;
  const chronological = [...sorted].reverse();
  for (const p of chronological) {
    if (p.result === "win") {
      currentWinStreak++;
      longestWinStreak = Math.max(longestWinStreak, currentWinStreak);
    } else {
      currentWinStreak = 0;
    }
  }

  let netPnlCents = 0;
  let totalStaked = 0;
  let totalOddsSum = 0;
  let totalStakeCentsSum = 0;
  let betsWithStake = 0;
  for (const b of userBetsAll) {
    if (b.profitCents !== null && b.profitCents !== undefined) {
      netPnlCents += b.profitCents;
    }
    if (b.stakeAmountCents) {
      totalStaked += b.stakeAmountCents;
      totalStakeCentsSum += b.stakeAmountCents;
      betsWithStake++;
    }
    totalOddsSum += b.oddsAmerican;
  }

  const totalBets = userBetsAll.length;
  const avgOdds = totalBets > 0 ? totalOddsSum / totalBets : 0;
  const avgStakeCents = betsWithStake > 0 ? Math.round(totalStakeCentsSum / betsWithStake) : 0;
  const profitabilityPercent = totalStaked > 0 ? (netPnlCents / totalStaked) * 100 : 0;

  let betsPerWeek = 0;
  if (userBetsAll.length > 1) {
    const oldestBet = userBetsAll.reduce((old, b) => 
      (b.createdAt < old.createdAt ? b : old), userBetsAll[0]);
    const weeksSinceFirst = Math.max(1, (Date.now() - oldestBet.createdAt.getTime()) / (7 * 24 * 60 * 60 * 1000));
    betsPerWeek = Math.round((userBetsAll.length / weeksSinceFirst) * 10) / 10;
  }

  const consistencyScore = Math.min(100, Math.round(
    (winRate * 40) + (Math.min(betsPerWeek, 10) * 3) + (longestWinStreak * 2)
  ));

  const settledBets = userBetsAll
    .filter(b => b.settledAt && b.profitCents !== null)
    .sort((a, b) => (a.settledAt!.getTime()) - (b.settledAt!.getTime()));
  
  let cumulativePnl = 0;
  const pnlHistory = settledBets.slice(-30).map(b => {
    cumulativePnl += (b.profitCents || 0);
    return { date: b.settledAt!.toISOString().slice(0, 10), pnl: cumulativePnl };
  });

  const weeklyPnl: { week: string; pnl: number }[] = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const weekStart = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
    const weekEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
    const weekLabel = weekStart.toISOString().slice(5, 10);
    let weekPnl = 0;
    for (const b of settledBets) {
      if (b.settledAt! >= weekStart && b.settledAt! < weekEnd) {
        weekPnl += (b.profitCents || 0);
      }
    }
    weeklyPnl.push({ week: weekLabel, pnl: weekPnl });
  }

  await db
    .insert(userStats)
    .values({
      userId,
      wins, losses, pushes,
      winRate: Math.round(winRate * 1000) / 1000,
      roi: Math.round(roi * 100) / 100,
      streak,
      longestWinStreak,
      netPnlCents,
      profitabilityPercent: Math.round(profitabilityPercent * 100) / 100,
      avgOdds: Math.round(avgOdds * 10) / 10,
      avgStakeCents,
      consistencyScore: Math.round(consistencyScore * 10) / 10,
      totalBets,
      betsPerWeek,
      pnlHistory,
      weeklyPnl,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userStats.userId,
      set: {
        wins, losses, pushes,
        winRate: Math.round(winRate * 1000) / 1000,
        roi: Math.round(roi * 100) / 100,
        streak,
        longestWinStreak,
        netPnlCents,
        profitabilityPercent: Math.round(profitabilityPercent * 100) / 100,
        avgOdds: Math.round(avgOdds * 10) / 10,
        avgStakeCents,
        consistencyScore: Math.round(consistencyScore * 10) / 10,
        totalBets,
        betsPerWeek,
        pnlHistory,
        weeklyPnl,
        updatedAt: new Date(),
      },
    });
}

export async function getSportsbooks(): Promise<Sportsbook[]> {
  return db.select().from(sportsbooks).orderBy(asc(sportsbooks.name));
}

export async function getSuggestedUsers(userId: string, limit: number = 10) {
  const followedIds = db
    .select({ id: follows.followingId })
    .from(follows)
    .where(eq(follows.followerId, userId));

  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      isPrivate: users.isPrivate,
    })
    .from(users)
    .where(
      and(
        ne(users.id, userId),
        sql`${users.id} NOT IN (${followedIds})`
      )
    )
    .limit(limit);
}

export async function searchUsers(query: string, limit: number = 20) {
  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      isPrivate: users.isPrivate,
    })
    .from(users)
    .where(
      or(
        ilike(users.username, `%${query}%`),
        ilike(users.displayName, `%${query}%`)
      )
    )
    .limit(limit);
}

export async function getPickCount(userId: string): Promise<number> {
  const [result] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(picks)
    .where(eq(picks.userId, userId));
  return result.count;
}

export async function getAllGamesForAdmin() {
  return db
    .select({
      game: games,
      league: {
        id: leagues.id,
        name: leagues.name,
      },
    })
    .from(games)
    .innerJoin(leagues, eq(games.leagueId, leagues.id))
    .orderBy(asc(games.startTime));
}

export async function createBet(data: {
  userId: string;
  sportsbookId?: string;
  sport?: string;
  league?: string;
  homeTeam?: string;
  awayTeam?: string;
  gameDate?: Date;
  marketType: string;
  selection: string;
  oddsAmerican: number;
  stakeAmountCents?: number;
  confidence: number;
  visibility: "public" | "followers" | "private";
  isHidden: boolean;
  result: "pending" | "win" | "loss" | "push";
  profitCents?: number;
  importSource: "manual" | "text_paste" | "csv" | "screenshot" | "lifetime_import";
  rawImportData?: string;
}): Promise<Bet> {
  const [bet] = await db.insert(bets).values(data).returning();

  // Auto-create a pick so the bet appears in the social feed
  // We need a game row to link to. Create a placeholder game if needed.
  if (!data.isHidden && data.visibility !== "private") {
    // Find or create a placeholder game for this bet
    let gameId: string | undefined;
    
    if (data.homeTeam && data.awayTeam) {
      // Look for an existing game matching these teams
      const existingGames = await db.select().from(games)
        .where(and(
          eq(games.homeTeam, data.homeTeam),
          eq(games.awayTeam, data.awayTeam),
        ))
        .limit(1);
      
      if (existingGames.length > 0) {
        gameId = existingGames[0].id;
      }
    }
    
    if (!gameId) {
      // Create a placeholder game using bet info
      const leaguesList = await db.select().from(leagues).limit(1);
      if (leaguesList.length > 0) {
        const [placeholderGame] = await db.insert(games).values({
          leagueId: leaguesList[0].id,
          homeTeam: data.homeTeam || data.selection,
          awayTeam: data.awayTeam || "Opponent",
          startTime: data.gameDate || new Date(Date.now() + 24 * 60 * 60 * 1000),
        }).returning();
        gameId = placeholderGame.id;
      }
    }
    
    if (gameId) {
      const marketTypeVal = ["spread", "total", "moneyline", "prop"].includes(data.marketType) 
        ? data.marketType as "spread" | "total" | "moneyline" | "prop"
        : "moneyline" as const;
      
      await db.insert(picks).values({
        userId: data.userId,
        gameId,
        betId: bet.id,
        marketType: marketTypeVal,
        selection: data.selection,
        oddsAmerican: data.oddsAmerican,
        confidence: data.confidence,
        visibility: data.visibility,
        isPaper: false,
        isHidden: data.isHidden,
        result: data.result,
      });
    }
  }

  return bet;
}

export async function createBetsBulk(betsData: Array<{
  userId: string;
  sportsbookId?: string;
  sport?: string;
  league?: string;
  homeTeam?: string;
  awayTeam?: string;
  gameDate?: Date;
  marketType: string;
  selection: string;
  oddsAmerican: number;
  stakeAmountCents?: number;
  confidence: number;
  visibility: "public" | "followers" | "private";
  isHidden: boolean;
  result: "pending" | "win" | "loss" | "push";
  profitCents?: number;
  importSource: "manual" | "text_paste" | "csv" | "screenshot" | "lifetime_import";
  rawImportData?: string;
}>): Promise<Bet[]> {
  if (betsData.length === 0) return [];
  return db.insert(bets).values(betsData).returning();
}

export async function getUserBets(userId: string, limit: number = 50, offset: number = 0): Promise<Bet[]> {
  return db.select().from(bets).where(eq(bets.userId, userId)).orderBy(desc(bets.createdAt)).limit(limit).offset(offset);
}

export async function getBetById(id: string): Promise<Bet | undefined> {
  const [bet] = await db.select().from(bets).where(eq(bets.id, id));
  return bet;
}

export async function updateBetResult(betId: string, result: "win" | "loss" | "push", profitCents?: number) {
  await db.update(bets).set({ result, profitCents, settledAt: new Date(), updatedAt: new Date() }).where(eq(bets.id, betId));
}

export async function getSportsbookConnections(userId: string): Promise<SportsbookConnection[]> {
  return db.select().from(sportsbookConnections).where(eq(sportsbookConnections.userId, userId));
}

export async function upsertSportsbookConnection(data: {
  userId: string;
  sportsbookId: string;
  autoPost?: boolean;
  defaultVisibility?: "public" | "followers" | "private";
  defaultProtected?: boolean;
}): Promise<SportsbookConnection> {
  const [conn] = await db.insert(sportsbookConnections).values({
    userId: data.userId,
    sportsbookId: data.sportsbookId,
    autoPost: data.autoPost ?? true,
    defaultVisibility: data.defaultVisibility ?? "public",
    defaultProtected: data.defaultProtected ?? false,
  }).onConflictDoUpdate({
    target: [sportsbookConnections.userId, sportsbookConnections.sportsbookId],
    set: {
      autoPost: data.autoPost ?? true,
      defaultVisibility: data.defaultVisibility ?? "public",
      defaultProtected: data.defaultProtected ?? false,
      updatedAt: new Date(),
    },
  }).returning();
  return conn;
}

export async function deleteSportsbookConnection(userId: string, sportsbookId: string) {
  await db.delete(sportsbookConnections).where(
    and(eq(sportsbookConnections.userId, userId), eq(sportsbookConnections.sportsbookId, sportsbookId))
  );
}

export async function getStatPrivacy(userId: string): Promise<StatPrivacy | undefined> {
  const [privacy] = await db.select().from(statPrivacySettings).where(eq(statPrivacySettings.userId, userId));
  return privacy;
}

export async function upsertStatPrivacy(userId: string, data: Partial<{
  showWinRate: boolean;
  showRoi: boolean;
  showNetPnl: boolean;
  showCharts: boolean;
  showVolume: boolean;
  showBreakdown: boolean;
  showAvgOdds: boolean;
  showAvgStake: boolean;
  excludeHiddenFromPublic: boolean;
}>): Promise<StatPrivacy> {
  const [privacy] = await db.insert(statPrivacySettings).values({
    userId,
    ...data,
  }).onConflictDoUpdate({
    target: statPrivacySettings.userId,
    set: { ...data, updatedAt: new Date() },
  }).returning();
  return privacy;
}

export async function tailAsPaper(userId: string, pickId: string, visibility: "public" | "followers" | "private" = "public"): Promise<Pick> {
  const originalPick = await getPickById(pickId);
  if (!originalPick) throw new Error("Pick not found");
  
  const [newPick] = await db.insert(picks).values({
    userId,
    gameId: originalPick.gameId,
    marketType: originalPick.marketType,
    selection: originalPick.selection,
    oddsAmerican: originalPick.oddsAmerican,
    confidence: originalPick.confidence,
    visibility,
    isPaper: true,
    isHidden: false,
    result: "pending",
  }).returning();
  
  await db.insert(tails).values({ userId, pickId }).onConflictDoNothing();
  
  return newPick;
}

export async function syncUpcomingGames() {
  let [mma] = await db.select().from(sports).where(eq(sports.name, "MMA"));
  if (!mma) {
    [mma] = await db.insert(sports).values({ name: "MMA" }).returning();
  }
  
  let [ufc] = await db.select().from(leagues).where(eq(leagues.name, "UFC"));
  if (!ufc) {
    [ufc] = await db.insert(leagues).values({ name: "UFC", sportId: mma.id }).returning();
  }

  let [soccer] = await db.select().from(sports).where(eq(sports.name, "Soccer"));
  if (!soccer) {
    [soccer] = await db.insert(sports).values({ name: "Soccer" }).returning();
  }
  let [mls] = await db.select().from(leagues).where(eq(leagues.name, "MLS"));
  if (!mls) {
    [mls] = await db.insert(leagues).values({ name: "MLS", sportId: soccer.id }).returning();
  }

  let [baseball] = await db.select().from(sports).where(eq(sports.name, "Baseball"));
  if (!baseball) {
    [baseball] = await db.insert(sports).values({ name: "Baseball" }).returning();
  }
  let [mlb] = await db.select().from(leagues).where(eq(leagues.name, "MLB"));
  if (!mlb) {
    [mlb] = await db.insert(leagues).values({ name: "MLB", sportId: baseball.id }).returning();
  }

  let [hockey] = await db.select().from(sports).where(eq(sports.name, "Hockey"));
  if (!hockey) {
    [hockey] = await db.insert(sports).values({ name: "Hockey" }).returning();
  }
  let [nhl] = await db.select().from(leagues).where(eq(leagues.name, "NHL"));
  if (!nhl) {
    [nhl] = await db.insert(leagues).values({ name: "NHL", sportId: hockey.id }).returning();
  }
  
  const now = new Date();
  
  const ufcEvents = [
    { homeTeam: "Fighter TBD", awayTeam: "Fighter TBD", label: "UFC Fight Night", daysFromNow: 3 },
    { homeTeam: "Fighter TBD", awayTeam: "Fighter TBD", label: "UFC 312", daysFromNow: 7 },
    { homeTeam: "Fighter TBD", awayTeam: "Fighter TBD", label: "UFC Fight Night", daysFromNow: 10 },
    { homeTeam: "Fighter TBD", awayTeam: "Fighter TBD", label: "UFC 313", daysFromNow: 14 },
  ];
  
  for (const evt of ufcEvents) {
    const startTime = new Date(now.getTime() + evt.daysFromNow * 24 * 60 * 60 * 1000);
    startTime.setHours(22, 0, 0, 0);
    const existing = await db.select().from(games)
      .where(and(
        eq(games.leagueId, ufc.id),
        gt(games.startTime, new Date(startTime.getTime() - 12 * 60 * 60 * 1000)),
        lt(games.startTime, new Date(startTime.getTime() + 12 * 60 * 60 * 1000)),
      )).limit(1);
    if (existing.length === 0) {
      await db.insert(games).values({
        leagueId: ufc.id,
        homeTeam: evt.label,
        awayTeam: evt.label + " Main Card",
        startTime,
      });
    }
  }
  
  const nhlGames = [
    { home: "New York Rangers", away: "Boston Bruins", days: 1 },
    { home: "Colorado Avalanche", away: "Vegas Golden Knights", days: 2 },
    { home: "Edmonton Oilers", away: "Toronto Maple Leafs", days: 3 },
    { home: "Tampa Bay Lightning", away: "Florida Panthers", days: 5 },
  ];
  for (const g of nhlGames) {
    const startTime = new Date(now.getTime() + g.days * 24 * 60 * 60 * 1000);
    startTime.setHours(19, 30, 0, 0);
    const existing = await db.select().from(games)
      .where(and(eq(games.leagueId, nhl.id), eq(games.homeTeam, g.home), eq(games.awayTeam, g.away)))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(games).values({ leagueId: nhl.id, homeTeam: g.home, awayTeam: g.away, startTime });
    }
  }

  const mlbGames = [
    { home: "New York Yankees", away: "Boston Red Sox", days: 1 },
    { home: "Los Angeles Dodgers", away: "San Francisco Giants", days: 2 },
    { home: "Houston Astros", away: "Texas Rangers", days: 3 },
    { home: "Atlanta Braves", away: "Philadelphia Phillies", days: 4 },
  ];
  for (const g of mlbGames) {
    const startTime = new Date(now.getTime() + g.days * 24 * 60 * 60 * 1000);
    startTime.setHours(19, 0, 0, 0);
    const existing = await db.select().from(games)
      .where(and(eq(games.leagueId, mlb.id), eq(games.homeTeam, g.home), eq(games.awayTeam, g.away)))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(games).values({ leagueId: mlb.id, homeTeam: g.home, awayTeam: g.away, startTime });
    }
  }

  return { message: "Games synced for UFC, NHL, MLB" };
}
