import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from "react";
import { apiRequest, getApiUrl, queryClient } from "@/lib/query-client";
import { fetch } from "expo/fetch";

interface UserStats {
  wins: number;
  losses: number;
  pushes: number;
  winRate: number;
  roi: number;
  streak: number;
  longestWinStreak: number;
  netPnlCents: number;
  profitabilityPercent: number;
  avgOdds: number;
  avgStakeCents: number;
  consistencyScore: number;
  totalBets: number;
  betsPerWeek: number;
  pnlHistory: { date: string; pnl: number }[];
  weeklyPnl: { week: string; pnl: number }[];
}

interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  bio: string;
  isPrivate: boolean;
  favoriteSports: string[];
  onboardingComplete: boolean;
  isAdmin: boolean;
  createdAt: string;
}

interface AuthContextValue {
  user: User | null;
  stats: UserStats | null;
  followerCount: number;
  followingCount: number;
  pickCount: number;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { username: string; email: string; password: string; displayName: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [pickCount, setPickCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL("/api/auth/me", baseUrl);
      const res = await fetch(url.toString(), { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setStats(data.stats || null);
        setFollowerCount(data.followerCount || 0);
        setFollowingCount(data.followingCount || 0);
        setPickCount(data.pickCount || 0);
      } else {
        setUser(null);
        setStats(null);
      }
    } catch {
      setUser(null);
      setStats(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiRequest("POST", "/api/auth/login", { email, password });
    const data = await res.json();
    setUser(data.user);
    setStats(data.stats || null);
    queryClient.invalidateQueries();
  };

  const register = async (data: { username: string; email: string; password: string; displayName: string }) => {
    const res = await apiRequest("POST", "/api/auth/register", data);
    const result = await res.json();
    setUser(result.user);
    queryClient.invalidateQueries();
  };

  const logout = async () => {
    await apiRequest("POST", "/api/auth/logout");
    setUser(null);
    setStats(null);
    setFollowerCount(0);
    setFollowingCount(0);
    setPickCount(0);
    queryClient.clear();
  };

  const value = useMemo(
    () => ({
      user,
      stats,
      followerCount,
      followingCount,
      pickCount,
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, stats, followerCount, followingCount, pickCount, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
