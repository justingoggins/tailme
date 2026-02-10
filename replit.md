# TailMe - Social Sports Picks Tracking App

## Overview
TailMe is a social-first mobile app for paper sports predictions tracking. Users can post picks, follow analysts, "tail" (save) picks, and track performance with stats like win rate, ROI, and streaks. No real money handling - sportsbook interactions are outbound only via deep links.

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
  settings.tsx         # Settings screen
  admin/settle.tsx     # Admin game settlement
components/            # Reusable components
  PickCard.tsx         # Social pick card
  UserAvatar.tsx       # Avatar with initials fallback
  StatChips.tsx        # W-L, ROI, streak chips
  TailButton.tsx       # Animated tail button
  SportsbookModal.tsx  # Sportsbook deep link modal
  SkeletonLoader.tsx   # Loading skeleton
constants/colors.ts    # Dark theme colors
lib/
  auth-context.tsx     # Auth provider
  query-client.ts      # API client
server/
  index.ts             # Express server
  routes.ts            # API routes
  storage.ts           # Database queries
  db.ts                # Drizzle connection
  seed.ts              # Seed data script
shared/schema.ts       # Drizzle schema + Zod validation
```

## Database
PostgreSQL with tables: users, follows, sports, leagues, games, picks, tails, sportsbooks, pick_links, user_stats, session

## Seed Data
- 2 sports (Football, Basketball), 4 leagues (NFL, NCAAF, NBA, NCAAB)
- ~30 games, 8 analyst users, ~28 picks, 5 sportsbooks
- Admin user: admin@tailme.app / admin123

## Key Design
- Dark mode default with emerald accent (#00D4AA)
- Inter font family
- Social-first UI inspired by Twitter/Instagram

## Recent Changes
- Initial build: Full stack implementation with auth, picks, feed, social graph, settlement
