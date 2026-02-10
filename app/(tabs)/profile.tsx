import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  RefreshControl,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Ionicons, Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import { getApiUrl } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import { UserAvatar } from "@/components/UserAvatar";
import { PickCard } from "@/components/PickCard";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import Colors from "@/constants/colors";

const SCREEN_WIDTH = Dimensions.get("window").width;
const CHART_HEIGHT = 200;
const CHART_PADDING = 40;

type StatsTab = "Overview" | "Charts" | "History";

function formatCents(cents: number): string {
  const dollars = Math.abs(cents) / 100;
  const formatted = dollars.toFixed(2);
  return cents < 0 ? `-$${formatted}` : `$${formatted}`;
}

function formatOdds(odds: number): string {
  return odds > 0 ? `+${odds}` : `${odds}`;
}

function getResultColor(result: string) {
  switch (result) {
    case "win":
      return Colors.dark.win;
    case "loss":
      return Colors.dark.loss;
    case "push":
      return Colors.dark.push;
    default:
      return Colors.dark.textTertiary;
  }
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function PnlLineChart({ data }: { data: { date: string; pnl: number }[] }) {
  const c = Colors.dark;
  if (!data || data.length < 2) {
    return (
      <View style={[chartStyles.chartContainer, { backgroundColor: c.surface }]}>
        <Text style={[chartStyles.chartTitle, { color: c.text }]}>P&L Trend</Text>
        <View style={chartStyles.emptyChart}>
          <Text style={{ color: c.textTertiary, fontFamily: "Inter_400Regular", fontSize: 13 }}>
            Not enough data for chart
          </Text>
        </View>
      </View>
    );
  }

  const values = data.map((d) => d.pnl);
  const maxVal = Math.max(...values, 0);
  const minVal = Math.min(...values, 0);
  const range = maxVal - minVal || 1;
  const chartWidth = SCREEN_WIDTH - 80;
  const pointSpacing = chartWidth / (data.length - 1);

  const gridLines = 4;
  const gridValues: number[] = [];
  for (let i = 0; i <= gridLines; i++) {
    gridValues.push(maxVal - (range * i) / gridLines);
  }

  const points = data.map((d, i) => ({
    x: i * pointSpacing,
    y: CHART_HEIGHT - ((d.pnl - minVal) / range) * CHART_HEIGHT,
    value: d.pnl,
    date: d.date,
  }));

  return (
    <View style={[chartStyles.chartContainer, { backgroundColor: c.surface }]}>
      <Text style={[chartStyles.chartTitle, { color: c.text }]}>P&L Trend</Text>
      <View style={chartStyles.chartBody}>
        <View style={chartStyles.yAxis}>
          {gridValues.map((val, i) => (
            <Text key={i} style={[chartStyles.yLabel, { color: c.textTertiary }]}>
              {formatCents(val)}
            </Text>
          ))}
        </View>
        <View style={[chartStyles.plotArea, { height: CHART_HEIGHT }]}>
          {gridValues.map((_, i) => (
            <View
              key={i}
              style={[
                chartStyles.gridLine,
                {
                  top: (CHART_HEIGHT / gridLines) * i,
                  backgroundColor: c.border,
                },
              ]}
            />
          ))}

          {points.map((point, i) => {
            if (i === 0) return null;
            const prev = points[i - 1];
            const dx = point.x - prev.x;
            const dy = point.y - prev.y;
            const length = Math.sqrt(dx * dx + dy * dy);
            const angle = Math.atan2(dy, dx) * (180 / Math.PI);
            const midColor = point.value >= 0 ? c.win : c.loss;

            return (
              <View
                key={`line-${i}`}
                style={{
                  position: "absolute",
                  left: prev.x,
                  top: prev.y,
                  width: length,
                  height: 2,
                  backgroundColor: midColor,
                  transform: [{ rotate: `${angle}deg` }],
                  transformOrigin: "left center",
                }}
              />
            );
          })}

          {points.map((point, i) => (
            <View
              key={`point-${i}`}
              style={{
                position: "absolute",
                left: point.x - 4,
                top: point.y - 4,
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: point.value >= 0 ? c.win : c.loss,
                borderWidth: 2,
                borderColor: c.surface,
              }}
            />
          ))}
        </View>
      </View>
      <View style={chartStyles.xAxis}>
        {data.map((d, i) => {
          if (data.length > 7 && i % Math.ceil(data.length / 6) !== 0 && i !== data.length - 1) return null;
          return (
            <Text
              key={i}
              style={[
                chartStyles.xLabel,
                {
                  color: c.textTertiary,
                  left: CHART_PADDING + i * pointSpacing - 18,
                },
              ]}
            >
              {formatDate(d.date)}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

function WeeklyBarChart({ data }: { data: { week: string; pnl: number }[] }) {
  const c = Colors.dark;
  if (!data || data.length === 0) {
    return (
      <View style={[chartStyles.chartContainer, { backgroundColor: c.surface }]}>
        <Text style={[chartStyles.chartTitle, { color: c.text }]}>Weekly Performance</Text>
        <View style={chartStyles.emptyChart}>
          <Text style={{ color: c.textTertiary, fontFamily: "Inter_400Regular", fontSize: 13 }}>
            No weekly data available
          </Text>
        </View>
      </View>
    );
  }

  const values = data.map((d) => d.pnl);
  const maxAbs = Math.max(...values.map(Math.abs), 1);
  const barAreaWidth = SCREEN_WIDTH - 80;
  const barWidth = Math.max(12, Math.min(40, (barAreaWidth - data.length * 4) / data.length));
  const halfHeight = CHART_HEIGHT / 2;

  return (
    <View style={[chartStyles.chartContainer, { backgroundColor: c.surface }]}>
      <Text style={[chartStyles.chartTitle, { color: c.text }]}>Weekly Performance</Text>
      <View style={[chartStyles.barChartArea, { height: CHART_HEIGHT }]}>
        <View
          style={[
            chartStyles.zeroLine,
            {
              top: halfHeight,
              backgroundColor: c.textTertiary,
            },
          ]}
        />
        <View style={chartStyles.barsRow}>
          {data.map((d, i) => {
            const barHeight = (Math.abs(d.pnl) / maxAbs) * (halfHeight - 10);
            const isPositive = d.pnl >= 0;
            return (
              <View key={i} style={chartStyles.barCol}>
                <View
                  style={{
                    width: barWidth,
                    height: barHeight,
                    backgroundColor: isPositive ? c.win : c.loss,
                    borderRadius: 4,
                    position: "absolute",
                    bottom: isPositive ? halfHeight : halfHeight - barHeight,
                  }}
                />
              </View>
            );
          })}
        </View>
      </View>
      <View style={chartStyles.barLabels}>
        {data.map((d, i) => (
          <Text key={i} style={[chartStyles.barLabel, { color: c.textTertiary }]} numberOfLines={1}>
            {d.week.length > 5 ? d.week.slice(-5) : d.week}
          </Text>
        ))}
      </View>
    </View>
  );
}

function StatCard({
  label,
  value,
  color,
  icon,
  progress,
}: {
  label: string;
  value: string;
  color?: string;
  icon?: React.ReactNode;
  progress?: number;
}) {
  const c = Colors.dark;
  return (
    <View style={[cardStyles.card, { backgroundColor: c.surfaceLight }]}>
      <View style={cardStyles.cardHeader}>
        {icon}
        <Text style={[cardStyles.cardLabel, { color: c.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[cardStyles.cardValue, { color: color || c.text }]}>{value}</Text>
      {progress !== undefined && (
        <View style={[cardStyles.progressBg, { backgroundColor: c.border }]}>
          <View
            style={[
              cardStyles.progressFill,
              {
                width: `${Math.min(100, Math.max(0, progress))}%` as any,
                backgroundColor: c.accent,
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

function BetHistoryCard({ bet }: { bet: any }) {
  const c = Colors.dark;
  const result = bet.result || "pending";
  const resultColor = getResultColor(result);

  return (
    <View style={[histStyles.betCard, { backgroundColor: c.surfaceLight, borderColor: c.border }]}>
      <View style={histStyles.betHeader}>
        <View style={histStyles.betInfo}>
          <Text style={[histStyles.betSelection, { color: c.text }]} numberOfLines={1}>
            {bet.selection || "Unknown"}
          </Text>
          <View style={histStyles.betMeta}>
            {bet.marketType && (
              <View style={[histStyles.marketChip, { backgroundColor: c.accentDim }]}>
                <Text style={[histStyles.marketChipText, { color: c.accent }]}>
                  {bet.marketType.toUpperCase()}
                </Text>
              </View>
            )}
            {bet.oddsAmerican != null && (
              <Text style={[histStyles.oddsText, { color: c.textSecondary }]}>
                {formatOdds(bet.oddsAmerican)}
              </Text>
            )}
          </View>
        </View>
        <View style={[histStyles.resultBadge, { backgroundColor: `${resultColor}20` }]}>
          <Text style={[histStyles.resultText, { color: resultColor }]}>
            {result.toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={histStyles.betFooter}>
        <View style={histStyles.betFooterLeft}>
          {bet.stakeCents != null && bet.stakeCents > 0 && (
            <Text style={[histStyles.stakeText, { color: c.textTertiary }]}>
              Stake: {formatCents(bet.stakeCents)}
            </Text>
          )}
          {bet.pnlCents != null && (
            <Text
              style={[
                histStyles.pnlText,
                { color: bet.pnlCents >= 0 ? c.win : c.loss },
              ]}
            >
              P&L: {formatCents(bet.pnlCents)}
            </Text>
          )}
        </View>
        <View style={histStyles.betFooterRight}>
          {bet.importSource && (
            <View style={[histStyles.sourceChip, { backgroundColor: c.secondaryDim }]}>
              <Feather name="download" size={10} color={c.secondary} />
              <Text style={[histStyles.sourceText, { color: c.secondary }]}>
                {bet.importSource}
              </Text>
            </View>
          )}
          {bet.createdAt && (
            <Text style={[histStyles.dateText, { color: c.textTertiary }]}>
              {formatDate(bet.createdAt)}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const { user, stats, followerCount, followingCount, pickCount, refreshUser, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<StatsTab>("Overview");

  const { data: myPicks, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["/api/users", user?.id, "picks"],
    queryFn: async () => {
      if (!user) return [];
      const baseUrl = getApiUrl();
      const url = new URL(`/api/users/${user.id}/picks`, baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
    staleTime: 30000,
  });

  const { data: betsData, isLoading: betsLoading } = useQuery({
    queryKey: ["/api/bets"],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL("/api/bets", baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user && activeTab === "History",
    staleTime: 30000,
  });

  const handleRefresh = useCallback(async () => {
    await refreshUser();
    refetch();
  }, []);

  if (!user) return null;

  const tabs: StatsTab[] = ["Overview", "Charts", "History"];

  const renderOverviewTab = () => {
    if (!stats) return null;
    const winRate = stats.winRate ?? 0;
    const roi = stats.roi ?? 0;

    return (
      <View style={styles.statsGrid}>
        <StatCard
          label="Record"
          value={`${stats.wins}-${stats.losses}-${stats.pushes}`}
          icon={<Ionicons name="trophy-outline" size={14} color={c.accent} />}
        />
        <StatCard
          label="Win Rate"
          value={`${winRate.toFixed(1)}%`}
          color={winRate >= 50 ? c.win : c.loss}
          icon={<Ionicons name="stats-chart-outline" size={14} color={winRate >= 50 ? c.win : c.loss} />}
        />
        <StatCard
          label="ROI"
          value={`${roi >= 0 ? "+" : ""}${roi.toFixed(1)}%`}
          color={roi >= 0 ? c.win : c.loss}
          icon={<Feather name="trending-up" size={14} color={roi >= 0 ? c.win : c.loss} />}
        />
        <StatCard
          label="Streak"
          value={`${stats.streak > 0 ? "+" : ""}${stats.streak}`}
          color={stats.streak > 0 ? c.win : stats.streak < 0 ? c.loss : c.text}
          icon={
            <Ionicons
              name={stats.streak > 0 ? "flame" : "trending-down"}
              size={14}
              color={stats.streak > 0 ? c.win : stats.streak < 0 ? c.loss : c.textTertiary}
            />
          }
        />
        <StatCard
          label="Net P&L"
          value={formatCents(stats.netPnlCents ?? 0)}
          color={(stats.netPnlCents ?? 0) >= 0 ? c.win : c.loss}
          icon={<Feather name="dollar-sign" size={14} color={(stats.netPnlCents ?? 0) >= 0 ? c.win : c.loss} />}
        />
        <StatCard
          label="Best Streak"
          value={`${stats.longestWinStreak ?? 0}W`}
          icon={<Ionicons name="flame-outline" size={14} color={c.accent} />}
        />
        <StatCard
          label="Avg Odds"
          value={formatOdds(stats.avgOdds ?? 0)}
          icon={<Feather name="hash" size={14} color={c.textSecondary} />}
        />
        <StatCard
          label="Consistency"
          value={`${(stats.consistencyScore ?? 0).toFixed(0)}%`}
          progress={stats.consistencyScore ?? 0}
          icon={<Feather name="bar-chart-2" size={14} color={c.accent} />}
        />
        <StatCard
          label="Total Bets"
          value={`${stats.totalBets ?? 0}`}
          icon={<Ionicons name="ticket-outline" size={14} color={c.textSecondary} />}
        />
        <StatCard
          label="Bets/Week"
          value={`${(stats.betsPerWeek ?? 0).toFixed(1)}`}
          icon={<Feather name="calendar" size={14} color={c.textSecondary} />}
        />
      </View>
    );
  };

  const renderChartsTab = () => {
    if (!stats) return null;
    return (
      <View style={styles.chartsContainer}>
        <PnlLineChart data={stats.pnlHistory ?? []} />
        <View style={{ height: 16 }} />
        <WeeklyBarChart data={stats.weeklyPnl ?? []} />
      </View>
    );
  };

  const renderHistoryTab = () => {
    const bets = Array.isArray(betsData) ? betsData : [];
    if (betsLoading) {
      return <SkeletonLoader count={3} />;
    }
    if (bets.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <Ionicons name="document-text-outline" size={36} color={c.textTertiary} />
          <Text style={[styles.emptyText, { color: c.textSecondary }]}>No bet history yet</Text>
        </View>
      );
    }
    return (
      <View style={styles.historyList}>
        {bets.map((bet: any, i: number) => (
          <BetHistoryCard key={bet.id || i} bet={bet} />
        ))}
      </View>
    );
  };

  const headerComponent = (
    <View style={styles.profileSection}>
      <View style={styles.avatarRow}>
        <UserAvatar url={user.avatarUrl} name={user.displayName || user.username} size={72} />
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: c.text }]}>{pickCount}</Text>
            <Text style={[styles.statLabel, { color: c.textSecondary }]}>Picks</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: c.text }]}>{followerCount}</Text>
            <Text style={[styles.statLabel, { color: c.textSecondary }]}>Followers</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: c.text }]}>{followingCount}</Text>
            <Text style={[styles.statLabel, { color: c.textSecondary }]}>Following</Text>
          </View>
        </View>
      </View>

      <View style={styles.nameSection}>
        <Text style={[styles.displayName, { color: c.text }]}>{user.displayName}</Text>
        <Text style={[styles.handle, { color: c.textSecondary }]}>@{user.username}</Text>
        {user.bio ? (
          <Text style={[styles.bio, { color: c.textSecondary }]}>{user.bio}</Text>
        ) : null}
        <View style={styles.privacyRow}>
          <Ionicons
            name={user.isPrivate ? "lock-closed-outline" : "globe-outline"}
            size={13}
            color={c.textTertiary}
          />
          <Text style={[styles.privacyText, { color: c.textTertiary }]}>
            {user.isPrivate ? "Private profile" : "Public profile"}
          </Text>
        </View>
      </View>

      <View style={styles.actionRow}>
        <Pressable
          style={[styles.editBtn, { borderColor: c.border }]}
          onPress={() => router.push("/settings")}
        >
          <Feather name="settings" size={16} color={c.text} />
          <Text style={[styles.editBtnText, { color: c.text }]}>Settings</Text>
        </Pressable>
        {user.isAdmin && (
          <Pressable
            style={[styles.editBtn, { borderColor: c.secondary, backgroundColor: c.secondaryDim }]}
            onPress={() => router.push("/admin/settle")}
          >
            <Feather name="shield" size={16} color={c.secondary} />
            <Text style={[styles.editBtnText, { color: c.secondary }]}>Admin</Text>
          </Pressable>
        )}
      </View>

      {stats && (stats.wins > 0 || stats.losses > 0 || stats.totalBets > 0) && (
        <View style={styles.statsSection}>
          <View style={styles.tabRow}>
            {tabs.map((tab) => (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: activeTab === tab ? c.accent : c.surfaceLight,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabChipText,
                    {
                      color: activeTab === tab ? "#000" : c.textSecondary,
                    },
                  ]}
                >
                  {tab}
                </Text>
              </Pressable>
            ))}
          </View>

          {activeTab === "Overview" && renderOverviewTab()}
          {activeTab === "Charts" && renderChartsTab()}
          {activeTab === "History" && renderHistoryTab()}
        </View>
      )}

      <View style={[styles.picksSectionHeader, { borderTopColor: c.border }]}>
        <Text style={[styles.picksTitle, { color: c.text }]}>My Picks</Text>
      </View>
    </View>
  );

  const picks = myPicks || [];

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + (Platform.OS === "web" ? 67 : 10),
            borderBottomColor: c.border,
          },
        ]}
      >
        <Text style={[styles.headerTitle, { color: c.text }]}>Profile</Text>
      </View>

      <FlatList
        data={picks}
        keyExtractor={(item: any) => item.pick.id}
        ListHeaderComponent={headerComponent}
        renderItem={({ item }: { item: any }) => (
          <PickCard
            pick={item.pick}
            user={item.user}
            game={item.game}
            league={item.league}
            tailCount={0}
            tailed={false}
            showUser={false}
          />
        )}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={handleRefresh} tintColor={c.accent} />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          isLoading ? (
            <SkeletonLoader count={2} />
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="create-outline" size={40} color={c.textTertiary} />
              <Text style={[styles.emptyText, { color: c.textSecondary }]}>
                No picks yet. Post your first prediction!
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 12,
    flex: 1,
    minWidth: "45%" as any,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  cardLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  cardValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
  },
  progressBg: {
    height: 4,
    borderRadius: 2,
    marginTop: 8,
    overflow: "hidden",
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
  },
});

const chartStyles = StyleSheet.create({
  chartContainer: {
    borderRadius: 16,
    padding: 16,
  },
  chartTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 16,
  },
  chartBody: {
    flexDirection: "row",
  },
  yAxis: {
    width: 50,
    justifyContent: "space-between",
    paddingRight: 8,
    height: CHART_HEIGHT,
  },
  yLabel: {
    fontSize: 9,
    fontFamily: "Inter_400Regular",
    textAlign: "right",
  },
  plotArea: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  gridLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    opacity: 0.3,
  },
  xAxis: {
    flexDirection: "row",
    marginTop: 8,
    height: 20,
    position: "relative",
  },
  xLabel: {
    fontSize: 9,
    fontFamily: "Inter_400Regular",
    position: "absolute",
    width: 36,
    textAlign: "center",
  },
  emptyChart: {
    height: CHART_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  barChartArea: {
    position: "relative",
    marginHorizontal: 10,
  },
  zeroLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    opacity: 0.5,
  },
  barsRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
    height: "100%",
  },
  barCol: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    position: "relative",
  },
  barLabels: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    marginTop: 8,
  },
  barLabel: {
    fontSize: 9,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    flex: 1,
  },
});

const histStyles = StyleSheet.create({
  betCard: {
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  betHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  betInfo: {
    flex: 1,
  },
  betSelection: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 6,
  },
  betMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  marketChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  marketChipText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
  },
  oddsText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  resultBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  resultText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  betFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  betFooterLeft: {
    flexDirection: "row",
    gap: 12,
  },
  betFooterRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stakeText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  pnlText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  sourceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sourceText: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
  },
  dateText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 0.5,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  profileSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  statsRow: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  statItem: {
    alignItems: "center",
  },
  statNumber: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  nameSection: {
    marginTop: 16,
  },
  displayName: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  handle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  bio: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginTop: 8,
    lineHeight: 20,
  },
  privacyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  privacyText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  editBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  statsSection: {
    marginTop: 20,
  },
  tabRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  tabChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tabChipText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chartsContainer: {
    gap: 0,
  },
  historyList: {
    gap: 0,
  },
  picksSectionHeader: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 0.5,
    marginBottom: 10,
  },
  picksTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  listContent: {
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: "center",
    paddingTop: 40,
    paddingHorizontal: 40,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
