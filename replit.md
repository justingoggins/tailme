# TailMe - Social Sports Picks Tracking App

## Overview
TailMe is a social-first mobile app for sports betting tracking. Users connect sportsbooks, import real bets (via text/CSV/screenshot), auto-post picks with privacy controls, follow analysts, tail picks, and track detailed performance stats with charts (P&L trends, win rate, ROI, consistency). The app supports both real bet tracking and paper picks, with granular stat privacy, protected bets, and sportsbook deep links. No money handling - all sportsbook interactions are outbound only.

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
  settings.tsx         # Settings screen (sportsbook connections, stat privacy nav)
  stat-privacy.tsx     # Granular stat privacy toggles
  admin/settle.tsx     # Admin game settlement
components/            # Reusable components
  PickCard.tsx         # Social pick card (supports bet-backed info, REAL/PAPER badges)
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
  routes.ts            # API routes (bets, sportsbook connections, stat privacy)
  storage.ts           # Database queries (bet CRUD, sportsbook connections, stat privacy, enhanced recalcUserStats)
  db.ts                # Drizzle connection
  seed.ts              # Seed data script
shared/schema.ts       # Drizzle schema + Zod validation
```

## Database
PostgreSQL with tables: users, follows, sports, leagues, games, picks, tails, sportsbooks, pick_links, user_stats, session, bets, sportsbook_connections, stat_privacy_settings

## Key Features
- **Import-first workflow**: Post tab defaults to bet import (text paste, CSV) with manual paper picks as secondary
- **Bet tracking**: Single and bulk bet imports with text parsing (selection, odds, stake, result)
- **Sportsbook connections**: Connect sportsbooks with auto-post settings, default visibility, and protected bet defaults
- **Enhanced stats**: P&L trends, weekly bar charts, consistency score, avg odds, avg stake, longest streaks
- **Stat privacy**: 9 granular toggles controlling which stats are visible to other users
- **Protected/hidden bets**: Hidden bets excluded from public stats and feed
- **REAL/PAPER badges**: PickCard visually distinguishes real imported bets from paper picks
- **Charts**: Custom React Native View-based charts (no external chart libraries for Expo Go compatibility)
- **Legal disclaimers**: "TailMe does not place bets or handle funds" on all sportsbook surfaces

## API Routes
- `POST /api/bets/import` - Import single bet
- `POST /api/bets/import/bulk` - Bulk import bets
- `GET /api/bets` - Get user's bets (paginated)
- `PATCH /api/bets/:betId/result` - Update bet result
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

## Key Design
- Dark mode default with emerald accent (#00D4AA)
- Inter font family
- Social-first UI inspired by Twitter/Instagram/Coinbase
- Import-first bet workflow with auto-posting

## Recent Changes
- Added import-first bet workflow: Post tab now defaults to bet import with text paste/CSV parsing
- Added sportsbook connection management in Settings
- Built granular stat privacy settings screen (9 toggles)
- Enhanced profile with tabbed stats dashboard (Overview, Charts, History)
- Custom P&L line chart and weekly bar chart built with pure React Native Views
- PickCard updated with bet-backed info, REAL/PAPER badges, hidden bet indicators
- Enhanced recalcUserStats with P&L history, weekly metrics, consistency score, avg odds/stake
- Legal disclaimers on all sportsbook surfaces
