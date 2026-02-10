import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Platform,
  Alert,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiRequest, getApiUrl, queryClient } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import Colors from "@/constants/colors";

export default function AdminSettleScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const [settlingGameId, setSettlingGameId] = useState<string | null>(null);
  const [homeScore, setHomeScore] = useState("");
  const [awayScore, setAwayScore] = useState("");

  const { data: gamesData, isLoading, refetch } = useQuery({
    queryKey: ["/api/admin/games"],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL("/api/admin/games", baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load games");
      return res.json();
    },
  });

  const handleSettle = async (gameId: string) => {
    const hs = parseInt(homeScore);
    const as_ = parseInt(awayScore);
    if (isNaN(hs) || isNaN(as_) || hs < 0 || as_ < 0) {
      Alert.alert("Invalid", "Please enter valid scores.");
      return;
    }
    try {
      await apiRequest("POST", `/api/admin/settle/${gameId}`, {
        homeScore: hs,
        awayScore: as_,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Settled", "Game settled and picks updated!");
      setSettlingGameId(null);
      setHomeScore("");
      setAwayScore("");
      refetch();
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tailboard"] });
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to settle game.");
    }
  };

  const games = gamesData || [];
  const formatTime = (d: string) => {
    const date = new Date(d);
    return `${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  };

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
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={24} color={c.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: c.text }]}>Admin - Settle Games</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={games}
        keyExtractor={(item: any) => item.game.id}
        renderItem={({ item }: { item: any }) => {
          const g = item.game;
          const isFinal = g.status === "final";
          const isSettling = settlingGameId === g.id;

          return (
            <View style={[styles.gameCard, { backgroundColor: c.card, borderColor: c.border }]}>
              <View style={styles.gameHeader}>
                <View style={[styles.leagueBadge, { backgroundColor: c.secondaryDim }]}>
                  <Text style={[styles.leagueText, { color: c.secondary }]}>{item.league.name}</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: isFinal
                        ? `${c.win}20`
                        : g.status === "live"
                        ? `${c.danger}20`
                        : `${c.textTertiary}20`,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      {
                        color: isFinal ? c.win : g.status === "live" ? c.danger : c.textTertiary,
                      },
                    ]}
                  >
                    {g.status.toUpperCase()}
                  </Text>
                </View>
              </View>

              <Text style={[styles.teams, { color: c.text }]}>
                {g.awayTeam} @ {g.homeTeam}
              </Text>
              <Text style={[styles.time, { color: c.textSecondary }]}>{formatTime(g.startTime)}</Text>

              {isFinal && (
                <Text style={[styles.finalScore, { color: c.win }]}>
                  Final: {g.awayScore} - {g.homeScore}
                </Text>
              )}

              {!isFinal && (
                <>
                  {isSettling ? (
                    <View style={styles.settleForm}>
                      <View style={styles.scoreRow}>
                        <View style={styles.scoreField}>
                          <Text style={[styles.scoreLabel, { color: c.textSecondary }]}>Home</Text>
                          <TextInput
                            style={[styles.scoreInput, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
                            value={homeScore}
                            onChangeText={setHomeScore}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor={c.textTertiary}
                          />
                        </View>
                        <Text style={[styles.scoreDash, { color: c.textTertiary }]}>-</Text>
                        <View style={styles.scoreField}>
                          <Text style={[styles.scoreLabel, { color: c.textSecondary }]}>Away</Text>
                          <TextInput
                            style={[styles.scoreInput, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
                            value={awayScore}
                            onChangeText={setAwayScore}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor={c.textTertiary}
                          />
                        </View>
                      </View>
                      <View style={styles.settleActions}>
                        <Pressable
                          style={[styles.cancelBtn, { borderColor: c.border }]}
                          onPress={() => setSettlingGameId(null)}
                        >
                          <Text style={[styles.cancelText, { color: c.textSecondary }]}>Cancel</Text>
                        </Pressable>
                        <Pressable
                          style={[styles.settleBtn, { backgroundColor: c.accent }]}
                          onPress={() => handleSettle(g.id)}
                        >
                          <Text style={styles.settleBtnText}>Settle</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      style={[styles.enterScoreBtn, { borderColor: c.accent }]}
                      onPress={() => {
                        setSettlingGameId(g.id);
                        setHomeScore("");
                        setAwayScore("");
                      }}
                    >
                      <Text style={[styles.enterScoreText, { color: c.accent }]}>Enter Score</Text>
                    </Pressable>
                  )}
                </>
              )}
            </View>
          );
        }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 0.5,
    gap: 12,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  gameCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  gameHeader: {
    flexDirection: "row",
    gap: 8,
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
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  teams: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  time: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 3,
  },
  finalScore: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    marginTop: 8,
  },
  enterScoreBtn: {
    marginTop: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
  enterScoreText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  settleForm: {
    marginTop: 10,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  scoreField: {
    flex: 1,
  },
  scoreLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginBottom: 4,
  },
  scoreInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  scoreDash: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    marginTop: 16,
  },
  settleActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
  cancelText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  settleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  settleBtnText: {
    color: "#000",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
});
