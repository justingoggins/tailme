# TailMe - Social Sports Picks Tracking App

## Overview
TailMe is a social-first mobile app for sports betting tracking. Users connect sportsbooks, import real bets primarily via screenshot (camera/gallery), auto-post picks with privacy controls, follow analysts, tail picks, and track detailed performance stats with charts (P&L trends, win rate, ROI, consistency). The app supports both real bet tracking and paper picks, with granular stat privacy, protected bets, and sportsbook deep links. No money handling - all sportsbook interactions are outbound only.

## Tech Stack
- **Frontend**: Expo (React Native) + TypeScript + Expo Router
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: Session-based with bcryptjs + express-session + connect-pg-simple
- **Font**: Inter (Google Fonts)
- **State**: React Query + Auth Context

## Project Structure
```
app/                    # Expo Router screens
  (auth)/              # Login & Register (modal)
  (tabs)/              # Main tab layout (Feed, Discover, Post, Tailboard, Profile)
  onboarding/          # Onboarding flow
  user/[id].tsx        # User profile screen
  settings.tsx         # Settings screen (sportsbook connections, email receipt beta, stat privacy nav)
  stat-privacy.tsx     # Granular stat privacy toggles
  admin/settle.tsx     # Admin game settlement
components/            # Reusable components
  PickCard.tsx         # Social pick card (supports bet-backed info, REAL/PAPER badges, Tail as Paper)
  UserAvatar.tsx       # Avatar with initials fallback
  StatChips.tsx        # W-L, ROI, streak chips
  TailButton.tsx       # Animated tail button
  SportsbookModal.tsx  # Sportsbook deep link modal
  SkeletonLoader.tsx   # Loading skeleton
constants/colors.ts    # Dark theme colors
lib/
  auth-context.tsx     # Auth provider (enhanced stats with charts data)
  query-client.ts      # API client
server/
  index.ts             # Express server
  routes.ts            # API routes (bets, sportsbook connections, stat privacy, tail-as-paper, syncGames)
  storage.ts           # Database queries (bet CRUD, sportsbook connections, stat privacy, syncUpcomingGames, tailAsPaper)
  db.ts                # Drizzle connection
  seed.ts              # Seed data script
shared/schema.ts       # Drizzle schema + Zod validation
```

## Database
PostgreSQL with tables: users, follows, sports, leagues, games, picks, tails, sportsbooks, pick_links, user_stats, session, bets, sportsbook_connections, stat_privacy_settings

## Key Features
- **Screenshot-first import**: Post tab defaults to screenshot import (camera/gallery) with manual paper picks as secondary
- **Bet tracking**: Screenshot-based bet import with manual form entry for details (selection, odds, stake, result)
- **Bet → Pick auto-posting**: Importing a bet automatically creates a pick row so it appears in the social feed
- **Tail as Paper**: Users can copy real bets as paper picks via "Tail as Paper" button on PickCard
- **Sportsbook connections**: Connect sportsbooks with auto-post settings, default visibility, and protected bet defaults
- **Enhanced stats**: P&L trends, weekly bar charts, consistency score, avg odds, avg stake, longest streaks
- **Stat privacy**: 9 granular toggles controlling which stats are visible to other users
- **Protected/hidden bets**: Hidden bets excluded from public stats and feed
- **REAL/PAPER badges**: PickCard visually distinguishes real imported bets from paper picks
- **$ values conditional display**: Stake/P&L only shown on real bets, hidden on paper picks
- **Expanded sports**: Football, Basketball, MMA/UFC, Hockey/NHL, Baseball/MLB, Soccer/MLS
- **Charts**: Custom React Native View-based charts (no external chart libraries for Expo Go compatibility)
- **Email receipt import**: Beta placeholder in Settings (coming soon)
- **Legal disclaimers**: "TailMe does not place bets or handle funds" on all sportsbook surfaces

## API Routes
- `POST /api/bets/import` - Import single bet (also creates pick for feed)
- `POST /api/bets/import/bulk` - Bulk import bets
- `GET /api/bets` - Get user's bets (paginated)
- `PATCH /api/bets/:betId/result` - Update bet result
- `POST /api/tail-as-paper/:pickId` - Copy a real bet as a paper pick
- `POST /api/syncGames` - Sync upcoming games for UFC, NHL, MLB (admin only)
- `GET /api/sportsbook-connections` - Get user's sportsbook connections
- `POST /api/sportsbook-connections` - Create/update sportsbook connection
- `DELETE /api/sportsbook-connections/:sportsbookId` - Remove sportsbook connection
- `GET /api/stat-privacy` - Get stat privacy settings
- `PUT /api/stat-privacy` - Update stat privacy settings
- `GET /api/users/:userId/stats` - Get user stats with privacy info

## Seed Data
- 2 sports (Football, Basketball), 4 leagues (NFL, NCAAF, NBA, NCAAB)
- ~30 games, 8 analyst users, ~28 picks, 5 sportsbooks
- Admin user: admin@tailme.app / admin123
- Additional sports/leagues (MMA, Hockey, Baseball, Soccer) created via syncGames

## Key Design
- Dark mode default with emerald accent (#00D4AA)
- Inter font family
- Social-first UI inspired by Twitter/Instagram/Coinbase
- Screenshot-first bet import workflow with auto-posting
- Feed includes user's own posts (not just followed users)

## Recent Changes
- Simplified import to screenshot-only: removed text paste/CSV, implemented camera/gallery with expo-image-picker
- Bet imports now create both bets AND picks rows with auto-generated placeholder games for feed visibility
- Added "Tail as Paper" feature: copy real bets as paper picks via PickCard button and POST /api/tail-as-paper/:pickId
- Expanded sports coverage: added MMA/UFC, NHL, MLB, Soccer with syncUpcomingGames() and admin endpoint
- Feed updated to include user's own posts and enriched with bet data for each pick
- $ values (stake, P&L) only shown on real bets, hidden on paper picks
- Email Receipt Import Beta placeholder added to Settings
- PickCard updated with onTailAsPaper callback and conditional $ display
