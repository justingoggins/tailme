import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pg from "pg";
import {
  registerSchema,
  loginSchema,
  createPickSchema,
  updateProfileSchema,
  settleGameSchema,
} from "@shared/schema";
import * as storage from "./storage";

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

function requireAuth(req: Request, res: Response, next: Function) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  next();
}

async function requireAdmin(req: Request, res: Response, next: Function) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  const user = await storage.getUserById(req.session.userId);
  if (!user?.isAdmin) {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
}

export async function registerRoutes(app: Express): Promise<Server> {
  const PgSession = connectPgSimple(session);
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

  app.use(
    session({
      store: new PgSession({
        pool,
        tableName: "session",
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || "tailme-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: false,
        sameSite: "lax",
      },
    })
  );

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const data = registerSchema.parse(req.body);
      const existingEmail = await storage.getUserByEmail(data.email);
      if (existingEmail) {
        return res.status(400).json({ message: "Email already in use" });
      }
      const existingUsername = await storage.getUserByUsername(data.username);
      if (existingUsername) {
        return res.status(400).json({ message: "Username already taken" });
      }
      const user = await storage.createUser(data);
      req.session.userId = user.id;
      const { password, ...safeUser } = user;
      res.json({ user: safeUser });
    } catch (e: any) {
      res.status(400).json({ message: e.message || "Invalid data" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const data = loginSchema.parse(req.body);
      const user = await storage.getUserByEmail(data.email);
      if (!user) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      const valid = await storage.verifyPassword(user, data.password);
      if (!valid) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      req.session.userId = user.id;
      const { password, ...safeUser } = user;
      const stats = await storage.getUserStats(user.id);
      res.json({ user: safeUser, stats });
    } catch (e: any) {
      res.status(400).json({ message: e.message || "Invalid data" });
    }
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy(() => {
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    const user = await storage.getUserById(req.session.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    const { password, ...safeUser } = user;
    const stats = await storage.getUserStats(user.id);
    const followerCount = await storage.getFollowerCount(user.id);
    const followingCount = await storage.getFollowingCount(user.id);
    const pickCount = await storage.getPickCount(user.id);
    res.json({ user: safeUser, stats, followerCount, followingCount, pickCount });
  });

  app.put("/api/profile", requireAuth, async (req: Request, res: Response) => {
    try {
      const data = updateProfileSchema.parse(req.body);
      const user = await storage.updateUser(req.session.userId!, data);
      const { password, ...safeUser } = user;
      res.json({ user: safeUser });
    } catch (e: any) {
      res.status(400).json({ message: e.message || "Invalid data" });
    }
  });

  app.get("/api/users/:userId", async (req: Request, res: Response) => {
    const user = await storage.getUserById(req.params.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    const { password, ...safeUser } = user;
    const stats = await storage.getUserStats(user.id);
    const followerCount = await storage.getFollowerCount(user.id);
    const followingCount = await storage.getFollowingCount(user.id);
    const pickCount = await storage.getPickCount(user.id);
    let isFollowing = false;
    if (req.session.userId) {
      isFollowing = await storage.isFollowing(req.session.userId, user.id);
    }
    res.json({ user: safeUser, stats, followerCount, followingCount, pickCount, isFollowing });
  });

  app.get("/api/users/:userId/picks", async (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const picks = await storage.getUserPicks(
      req.params.userId,
      req.session.userId || null,
      limit,
      offset
    );
    res.json(picks);
  });

  app.post("/api/follow/:userId", requireAuth, async (req: Request, res: Response) => {
    if (req.session.userId === req.params.userId) {
      return res.status(400).json({ message: "Cannot follow yourself" });
    }
    await storage.followUser(req.session.userId!, req.params.userId);
    res.json({ success: true });
  });

  app.delete("/api/follow/:userId", requireAuth, async (req: Request, res: Response) => {
    await storage.unfollowUser(req.session.userId!, req.params.userId);
    res.json({ success: true });
  });

  app.get("/api/following", requireAuth, async (req: Request, res: Response) => {
    const following = await storage.getFollowing(req.session.userId!);
    res.json(following);
  });

  app.get("/api/followers", requireAuth, async (req: Request, res: Response) => {
    const followers = await storage.getFollowers(req.session.userId!);
    res.json(followers);
  });

  app.get("/api/sports", async (_req: Request, res: Response) => {
    const sportsList = await storage.getSports();
    res.json(sportsList);
  });

  app.get("/api/leagues", async (req: Request, res: Response) => {
    const sportId = req.query.sportId as string | undefined;
    const leaguesList = sportId
      ? await storage.getLeaguesBySport(sportId)
      : await storage.getLeagues();
    res.json(leaguesList);
  });

  app.get("/api/games", async (req: Request, res: Response) => {
    const leagueId = req.query.leagueId as string | undefined;
    const upcoming = req.query.upcoming === "true";
    const gamesList = upcoming
      ? await storage.getUpcomingGames(leagueId)
      : await storage.getGames(leagueId);
    res.json(gamesList);
  });

  app.post("/api/picks", requireAuth, async (req: Request, res: Response) => {
    try {
      const data = createPickSchema.parse(req.body);
      const game = await storage.getGameById(data.gameId);
      if (!game) {
        return res.status(404).json({ message: "Game not found" });
      }
      if (new Date() >= game.startTime) {
        return res.status(400).json({ message: "Game has already started - picks are locked" });
      }
      const pick = await storage.createPick({
        userId: req.session.userId!,
        ...data,
      });
      res.json(pick);
    } catch (e: any) {
      res.status(400).json({ message: e.message || "Invalid data" });
    }
  });

  app.get("/api/feed", requireAuth, async (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const feedPicks = await storage.getFeedPicks(req.session.userId!, limit, offset);

    const enriched = await Promise.all(
      feedPicks.map(async (item) => {
        const tailCount = await storage.getTailCount(item.pick.id);
        const tailed = await storage.isTailed(req.session.userId!, item.pick.id);
        const stats = await storage.getUserStats(item.user.id);
        return { ...item, tailCount, tailed, stats };
      })
    );

    res.json(enriched);
  });

  app.get("/api/discover", requireAuth, async (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const discoverPicks = await storage.getDiscoverPicks(req.session.userId!, limit, offset);

    const enriched = await Promise.all(
      discoverPicks.map(async (item) => {
        const tailCount = await storage.getTailCount(item.pick.id);
        const tailed = await storage.isTailed(req.session.userId!, item.pick.id);
        const stats = await storage.getUserStats(item.user.id);
        return { ...item, tailCount, tailed, stats };
      })
    );

    res.json(enriched);
  });

  app.get("/api/discover/users", requireAuth, async (req: Request, res: Response) => {
    const users = await storage.getSuggestedUsers(req.session.userId!);
    const enriched = await Promise.all(
      users.map(async (u) => {
        const stats = await storage.getUserStats(u.id);
        const followerCount = await storage.getFollowerCount(u.id);
        return { ...u, stats, followerCount };
      })
    );
    res.json(enriched);
  });

  app.post("/api/tail/:pickId", requireAuth, async (req: Request, res: Response) => {
    const pick = await storage.getPickById(req.params.pickId);
    if (!pick) {
      return res.status(404).json({ message: "Pick not found" });
    }
    await storage.tailPick(req.session.userId!, req.params.pickId);
    res.json({ success: true });
  });

  app.delete("/api/tail/:pickId", requireAuth, async (req: Request, res: Response) => {
    await storage.untailPick(req.session.userId!, req.params.pickId);
    res.json({ success: true });
  });

  app.get("/api/tailboard", requireAuth, async (req: Request, res: Response) => {
    const settled = req.query.settled === "true";
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const tailedPicks = await storage.getTailedPicks(req.session.userId!, settled, limit, offset);

    const enriched = await Promise.all(
      tailedPicks.map(async (item) => {
        const tailCount = await storage.getTailCount(item.pick.id);
        const stats = await storage.getUserStats(item.user.id);
        return { ...item, tailCount, tailed: true, stats };
      })
    );

    res.json(enriched);
  });

  app.get("/api/sportsbooks", async (_req: Request, res: Response) => {
    const books = await storage.getSportsbooks();
    res.json(books);
  });

  app.get("/api/search", async (req: Request, res: Response) => {
    const q = req.query.q as string;
    if (!q || q.length < 2) {
      return res.json([]);
    }
    const results = await storage.searchUsers(q);
    res.json(results);
  });

  app.get("/api/admin/games", requireAdmin, async (_req: Request, res: Response) => {
    const gamesList = await storage.getAllGamesForAdmin();
    res.json(gamesList);
  });

  app.post("/api/admin/settle/:gameId", requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = settleGameSchema.parse(req.body);
      await storage.settleGame(req.params.gameId, data.homeScore, data.awayScore);
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ message: e.message || "Invalid data" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
