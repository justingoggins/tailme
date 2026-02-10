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
  type User,
  type Pick,
  type Game,
  type Sport,
  type League,
  type Tail,
  type Sportsbook,
  type UserStat,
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
        inArray(picks.userId, followedUsers),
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

  let wins = 0,
    losses = 0,
    pushes = 0;
  for (const p of userPicks) {
    if (p.result === "win") wins++;
    else if (p.result === "loss") losses++;
    else pushes++;
  }

  const total = wins + losses;
  const winRate = total > 0 ? wins / total : 0;

  let roi = 0;
  for (const p of userPicks) {
    if (p.result === "win") {
      if (p.oddsAmerican > 0) {
        roi += p.oddsAmerican / 100;
      } else {
        roi += 100 / Math.abs(p.oddsAmerican);
      }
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

  await db
    .insert(userStats)
    .values({
      userId,
      wins,
      losses,
      pushes,
      winRate: Math.round(winRate * 1000) / 1000,
      roi: Math.round(roi * 100) / 100,
      streak,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userStats.userId,
      set: {
        wins,
        losses,
        pushes,
        winRate: Math.round(winRate * 1000) / 1000,
        roi: Math.round(roi * 100) / 100,
        streak,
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
