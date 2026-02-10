import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from "react-native";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { StatChips } from "./StatChips";
import { TailButton } from "./TailButton";
import { UserAvatar } from "./UserAvatar";

interface PickCardProps {
  pick: any;
  user: any;
  game: any;
  league: any;
  stats?: any;
  tailCount: number;
  tailed: boolean;
  onTail?: (pickId: string, tailed: boolean) => void;
  onTailAsPaper?: (pickId: string) => void;
  onSportsbook?: (pick: any) => void;
  showUser?: boolean;
  bet?: any;
}

function getMarketLabel(type: string) {
  switch (type) {
    case "moneyline": return "ML";
    case "spread": return "SPR";
    case "total": return "TOT";
    case "prop": return "PROP";
    default: return type.toUpperCase();
  }
}

function getOddsDisplay(odds: number) {
  return odds > 0 ? `+${odds}` : `${odds}`;
}

function getConfidenceStars(confidence: number) {
  return Array.from({ length: 5 }, (_, i) => i < confidence);
}

function getVisibilityIcon(visibility: string) {
  switch (visibility) {
    case "public": return "globe-outline" as const;
    case "followers": return "people-outline" as const;
    case "private": return "lock-closed-outline" as const;
    default: return "globe-outline" as const;
  }
}

function getResultColor(result: string) {
  switch (result) {
    case "win": return Colors.dark.win;
    case "loss": return Colors.dark.loss;
    case "push": return Colors.dark.push;
    default: return Colors.dark.textTertiary;
  }
}

function getTimeSince(dateStr: string) {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "now";
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return `${Math.floor(diffDays / 7)}w`;
}

function formatGameTime(dateStr: string) {
  const d = new Date(dateStr);
  const month = d.toLocaleDateString("en-US", { month: "short" });
  const day = d.getDate();
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${month} ${day} ${time}`;
}

export function PickCard({
  pick,
  user,
  game,
  league,
  stats,
  tailCount,
  tailed,
  onTail,
  onTailAsPaper,
  onSportsbook,
  showUser = true,
  bet,
}: PickCardProps) {
  const c = Colors.dark;
  const stars = getConfidenceStars(pick.confidence);
  const isSettled = pick.result !== "pending";

  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      {showUser && (
        <Pressable
          style={styles.userRow}
          onPress={() => router.push({ pathname: "/user/[id]", params: { id: user.id } })}
        >
          <UserAvatar url={user.avatarUrl} name={user.displayName || user.username} size={40} />
          <View style={styles.userInfo}>
            <View style={styles.nameRow}>
              <Text style={[styles.displayName, { color: c.text }]} numberOfLines={1}>
                {user.displayName || user.username}
              </Text>
              <Text style={[styles.handle, { color: c.textSecondary }]}>
                @{user.username}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={[styles.timeText, { color: c.textTertiary }]}>
                {getTimeSince(pick.createdAt)}
              </Text>
              <Ionicons
                name={getVisibilityIcon(pick.visibility)}
                size={12}
                color={c.textTertiary}
                style={{ marginLeft: 6 }}
              />
              {pick.isHidden && (
                <>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={12}
                    color={c.textTertiary}
                    style={{ marginLeft: 4 }}
                  />
                  <Text style={[styles.protectedLabel, { color: c.textTertiary }]}>Protected</Text>
                </>
              )}
            </View>
          </View>
          {stats && (
            <StatChips
              wins={stats.wins}
              losses={stats.losses}
              winRate={stats.winRate}
              streak={stats.streak}
              compact
            />
          )}
        </Pressable>
      )}

      <View style={[styles.pickContent, { borderColor: c.border }]}>
        <View style={styles.leagueRow}>
          <View style={[styles.leagueBadge, { backgroundColor: c.secondaryDim }]}>
            <Text style={[styles.leagueText, { color: c.secondary }]}>{league.name}</Text>
          </View>
          <View style={[styles.marketBadge, { backgroundColor: c.accentDim }]}>
            <Text style={[styles.marketText, { color: c.accent }]}>{getMarketLabel(pick.marketType)}</Text>
          </View>
          {bet && !pick.isPaper && (
            <View style={[styles.badgeReal, { backgroundColor: `${c.accent}20` }]}>
              <Text style={[styles.badgeRealText, { color: c.accent }]}>REAL</Text>
            </View>
          )}
          {pick.isPaper && (
            <View style={[styles.badgePaper, { backgroundColor: c.secondaryDim }]}>
              <Text style={[styles.badgePaperText, { color: c.secondary }]}>PAPER</Text>
            </View>
          )}
          {isSettled && (
            <View
              style={[
                styles.resultBadge,
                { backgroundColor: `${getResultColor(pick.result)}20` },
              ]}
            >
              <Text style={[styles.resultText, { color: getResultColor(pick.result) }]}>
                {pick.result.toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        <Text style={[styles.gameText, { color: c.textSecondary }]} numberOfLines={1}>
          {game.awayTeam} @ {game.homeTeam}
        </Text>

        <View style={styles.selectionRow}>
          <Text style={[styles.selectionText, { color: c.text }]} numberOfLines={2}>
            {pick.selection}
          </Text>
          <View style={[styles.oddsBadge, { backgroundColor: c.surfaceLight }]}>
            <Text style={[styles.oddsText, { color: c.accent }]}>
              {getOddsDisplay(pick.oddsAmerican)}
            </Text>
          </View>
        </View>

        {!pick.isPaper && bet && (
          <View style={[styles.betInfoRow, { borderTopColor: c.border }]}>
            {bet.stakeAmountCents != null && (
              <View style={styles.betInfoItem}>
                <Text style={[styles.betInfoLabel, { color: c.textTertiary }]}>Stake</Text>
                <Text style={[styles.betInfoValue, { color: c.text }]}>
                  ${(bet.stakeAmountCents / 100).toFixed(2)}
                </Text>
              </View>
            )}
            {bet.profitCents != null && (
              <View style={styles.betInfoItem}>
                <Text style={[styles.betInfoLabel, { color: c.textTertiary }]}>P&L</Text>
                <Text
                  style={[
                    styles.betInfoValue,
                    { color: bet.profitCents >= 0 ? c.win : c.loss },
                  ]}
                >
                  {bet.profitCents >= 0 ? "+" : "-"}${Math.abs(bet.profitCents / 100).toFixed(2)}
                </Text>
              </View>
            )}
            {bet.sportsbookName && (
              <View style={styles.betInfoItem}>
                <Text style={[styles.betInfoLabel, { color: c.textTertiary }]}>Book</Text>
                <Text style={[styles.betInfoValue, { color: c.textSecondary }]}>
                  {bet.sportsbookName}
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.bottomRow}>
          <View style={styles.confidenceRow}>
            {stars.map((filled, i) => (
              <Ionicons
                key={i}
                name={filled ? "star" : "star-outline"}
                size={12}
                color={filled ? c.push : c.textTertiary}
              />
            ))}
          </View>

          <Text style={[styles.gameTimeText, { color: c.textTertiary }]}>
            {formatGameTime(game.startTime)}
          </Text>
        </View>
      </View>

      <View style={styles.actionRow}>
        <TailButton
          tailed={tailed}
          tailCount={tailCount}
          onPress={() => onTail?.(pick.id, tailed)}
        />

        {onTailAsPaper && !pick.isPaper && (
          <Pressable
            style={[styles.tailPaperBtn, { borderColor: c.secondary }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onTailAsPaper(pick.id);
            }}
          >
            <Ionicons name="copy-outline" size={14} color={c.secondary} />
            <Text style={[styles.tailPaperBtnText, { color: c.secondary }]}>
              Tail as Paper
            </Text>
          </Pressable>
        )}

        {onSportsbook && (
          <Pressable
            style={[styles.sportsbookBtn, { borderColor: c.border }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onSportsbook({ pick, game, league });
            }}
          >
            <Feather name="external-link" size={14} color={c.textSecondary} />
            <Text style={[styles.sportsbookBtnText, { color: c.textSecondary }]}>
              Bet on...
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 16,
    marginBottom: 12,
    overflow: "hidden",
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    paddingBottom: 10,
  },
  userInfo: {
    flex: 1,
    marginLeft: 10,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  displayName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  handle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
  },
  timeText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  pickContent: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderTopWidth: 0.5,
    paddingTop: 10,
  },
  leagueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  leagueBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  leagueText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  marketBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  marketText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
  },
  resultBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  resultText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  gameText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginBottom: 6,
  },
  selectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  selectionText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  oddsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  oddsText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  confidenceRow: {
    flexDirection: "row",
    gap: 2,
  },
  gameTimeText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  sportsbookBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  sportsbookBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  tailPaperBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  tailPaperBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  protectedLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginLeft: 3,
  },
  badgeReal: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeRealText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  badgePaper: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgePaperText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  betInfoRow: {
    flexDirection: "row" as const,
    gap: 12,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 0.5,
  },
  betInfoItem: {
    gap: 1,
  },
  betInfoLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  betInfoValue: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
