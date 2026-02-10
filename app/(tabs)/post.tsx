import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  Alert,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiRequest, getApiUrl, queryClient } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import Colors from "@/constants/colors";

export default function PostScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();

  const [sports, setSports] = useState<any[]>([]);
  const [leagues, setLeagues] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);

  const [selectedSport, setSelectedSport] = useState<any>(null);
  const [selectedLeague, setSelectedLeague] = useState<any>(null);
  const [selectedGame, setSelectedGame] = useState<any>(null);
  const [marketType, setMarketType] = useState<string>("moneyline");
  const [selection, setSelection] = useState("");
  const [odds, setOdds] = useState("");
  const [confidence, setConfidence] = useState(3);
  const [visibility, setVisibility] = useState<string>("public");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"game" | "details">("game");

  useEffect(() => {
    loadSports();
  }, []);

  useEffect(() => {
    if (selectedSport) loadLeagues(selectedSport.id);
  }, [selectedSport]);

  useEffect(() => {
    if (selectedLeague) loadGames(selectedLeague.id);
  }, [selectedLeague]);

  const loadSports = async () => {
    try {
      const baseUrl = getApiUrl();
      const res = await expoFetch(new URL("/api/sports", baseUrl).toString(), { credentials: "include" });
      if (res.ok) setSports(await res.json());
    } catch {}
  };

  const loadLeagues = async (sportId: string) => {
    try {
      const baseUrl = getApiUrl();
      const res = await expoFetch(
        new URL(`/api/leagues?sportId=${sportId}`, baseUrl).toString(),
        { credentials: "include" }
      );
      if (res.ok) setLeagues(await res.json());
    } catch {}
  };

  const loadGames = async (leagueId: string) => {
    try {
      const baseUrl = getApiUrl();
      const res = await expoFetch(
        new URL(`/api/games?leagueId=${leagueId}&upcoming=true`, baseUrl).toString(),
        { credentials: "include" }
      );
      if (res.ok) setGames(await res.json());
    } catch {}
  };

  const handlePost = async () => {
    if (!selectedGame || !selection.trim() || !odds.trim()) {
      Alert.alert("Missing Info", "Please fill in all required fields.");
      return;
    }
    const oddsNum = parseInt(odds);
    if (isNaN(oddsNum)) {
      Alert.alert("Invalid Odds", "Please enter valid American odds (e.g., -110 or +150).");
      return;
    }
    setLoading(true);
    try {
      await apiRequest("POST", "/api/picks", {
        gameId: selectedGame.id,
        marketType,
        selection: selection.trim(),
        oddsAmerican: oddsNum,
        confidence,
        visibility,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/discover"] });
      setSelectedGame(null);
      setSelectedLeague(null);
      setSelectedSport(null);
      setSelection("");
      setOdds("");
      setConfidence(3);
      setStep("game");
      Alert.alert("Pick Posted", "Your prediction is live!");
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to post pick.");
    } finally {
      setLoading(false);
    }
  };

  const formatGameTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  };

  const markets = [
    { value: "moneyline", label: "ML" },
    { value: "spread", label: "Spread" },
    { value: "total", label: "Total" },
    { value: "prop", label: "Prop" },
  ];

  const visibilities = [
    { value: "public", icon: "globe-outline" as const, label: "Public" },
    { value: "followers", icon: "people-outline" as const, label: "Followers" },
    { value: "private", icon: "lock-closed-outline" as const, label: "Private" },
  ];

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
        <Text style={[styles.headerTitle, { color: c.text }]}>New Pick</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {step === "game" ? (
          <>
            <Text style={[styles.sectionTitle, { color: c.text }]}>Sport</Text>
            <View style={styles.chipRow}>
              {sports.map((s) => (
                <Pressable
                  key={s.id}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selectedSport?.id === s.id ? c.accentDim : c.surface,
                      borderColor: selectedSport?.id === s.id ? c.accent : c.border,
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedSport(s);
                    setSelectedLeague(null);
                    setSelectedGame(null);
                  }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: selectedSport?.id === s.id ? c.accent : c.text },
                    ]}
                  >
                    {s.name}
                  </Text>
                </Pressable>
              ))}
            </View>

            {selectedSport && (
              <>
                <Text style={[styles.sectionTitle, { color: c.text }]}>League</Text>
                <View style={styles.chipRow}>
                  {leagues.map((l) => (
                    <Pressable
                      key={l.id}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selectedLeague?.id === l.id ? c.accentDim : c.surface,
                          borderColor: selectedLeague?.id === l.id ? c.accent : c.border,
                        },
                      ]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setSelectedLeague(l);
                        setSelectedGame(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: selectedLeague?.id === l.id ? c.accent : c.text },
                        ]}
                      >
                        {l.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            {selectedLeague && (
              <>
                <Text style={[styles.sectionTitle, { color: c.text }]}>Game</Text>
                <View style={styles.gamesCol}>
                  {games.length === 0 ? (
                    <Text style={[styles.noGames, { color: c.textSecondary }]}>
                      No upcoming games in this league
                    </Text>
                  ) : (
                    games.map((g) => (
                      <Pressable
                        key={g.id}
                        style={[
                          styles.gameCard,
                          {
                            backgroundColor: selectedGame?.id === g.id ? c.accentDim : c.surface,
                            borderColor: selectedGame?.id === g.id ? c.accent : c.border,
                          },
                        ]}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setSelectedGame(g);
                        }}
                      >
                        <Text style={[styles.gameTeams, { color: c.text }]}>
                          {g.awayTeam} @ {g.homeTeam}
                        </Text>
                        <Text style={[styles.gameTime, { color: c.textSecondary }]}>
                          {formatGameTime(g.startTime)}
                        </Text>
                        {selectedGame?.id === g.id && (
                          <Ionicons name="checkmark-circle" size={18} color={c.accent} style={{ position: "absolute", right: 12, top: 14 }} />
                        )}
                      </Pressable>
                    ))
                  )}
                </View>
              </>
            )}

            {selectedGame && (
              <Pressable
                style={[styles.nextBtn, { backgroundColor: c.accent }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setStep("details");
                }}
              >
                <Text style={styles.nextBtnText}>Next</Text>
                <Ionicons name="arrow-forward" size={16} color="#000" />
              </Pressable>
            )}
          </>
        ) : (
          <>
            <View style={[styles.selectedGameBanner, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.selectedGameText, { color: c.text }]}>
                {selectedGame.awayTeam} @ {selectedGame.homeTeam}
              </Text>
              <Pressable onPress={() => setStep("game")}>
                <Text style={[styles.changeText, { color: c.accent }]}>Change</Text>
              </Pressable>
            </View>

            <Text style={[styles.sectionTitle, { color: c.text }]}>Market</Text>
            <View style={styles.chipRow}>
              {markets.map((m) => (
                <Pressable
                  key={m.value}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: marketType === m.value ? c.accentDim : c.surface,
                      borderColor: marketType === m.value ? c.accent : c.border,
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setMarketType(m.value);
                  }}
                >
                  <Text style={[styles.chipText, { color: marketType === m.value ? c.accent : c.text }]}>
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.sectionTitle, { color: c.text }]}>Your Pick</Text>
            <View style={[styles.inputContainer, { backgroundColor: c.surface, borderColor: c.border }]}>
              <TextInput
                style={[styles.input, { color: c.text }]}
                placeholder={
                  marketType === "moneyline"
                    ? `e.g., ${selectedGame.homeTeam}`
                    : marketType === "spread"
                    ? `e.g., ${selectedGame.homeTeam} -3.5`
                    : marketType === "total"
                    ? "e.g., Over 45.5"
                    : "Enter your prop pick"
                }
                placeholderTextColor={c.textTertiary}
                value={selection}
                onChangeText={setSelection}
              />
            </View>

            <Text style={[styles.sectionTitle, { color: c.text }]}>Odds (American)</Text>
            <View style={[styles.inputContainer, { backgroundColor: c.surface, borderColor: c.border }]}>
              <TextInput
                style={[styles.input, { color: c.text }]}
                placeholder="e.g., -110 or +150"
                placeholderTextColor={c.textTertiary}
                value={odds}
                onChangeText={setOdds}
                keyboardType="numeric"
              />
            </View>

            <Text style={[styles.sectionTitle, { color: c.text }]}>Confidence</Text>
            <View style={styles.confidenceRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setConfidence(n);
                  }}
                >
                  <Ionicons
                    name={n <= confidence ? "star" : "star-outline"}
                    size={28}
                    color={n <= confidence ? c.push : c.textTertiary}
                  />
                </Pressable>
              ))}
            </View>

            <Text style={[styles.sectionTitle, { color: c.text }]}>Visibility</Text>
            <View style={styles.chipRow}>
              {visibilities.map((v) => (
                <Pressable
                  key={v.value}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: visibility === v.value ? c.accentDim : c.surface,
                      borderColor: visibility === v.value ? c.accent : c.border,
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setVisibility(v.value);
                  }}
                >
                  <Ionicons name={v.icon} size={14} color={visibility === v.value ? c.accent : c.textSecondary} />
                  <Text style={[styles.chipText, { color: visibility === v.value ? c.accent : c.text }]}>
                    {v.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.postBtn,
                { backgroundColor: c.accent, opacity: pressed || loading ? 0.8 : 1 },
              ]}
              onPress={handlePost}
              disabled={loading}
            >
              <Ionicons name="arrow-up" size={18} color="#000" />
              <Text style={styles.postBtnText}>
                {loading ? "Posting..." : "Post Pick"}
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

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
  content: {
    padding: 20,
    paddingBottom: 120,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 10,
    marginTop: 18,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  gamesCol: {
    gap: 8,
  },
  gameCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  gameTeams: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  gameTime: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 3,
  },
  noGames: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    paddingVertical: 20,
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 48,
    borderRadius: 12,
    marginTop: 24,
  },
  nextBtnText: {
    color: "#000",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  selectedGameBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  selectedGameText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  changeText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  inputContainer: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    justifyContent: "center",
  },
  input: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  confidenceRow: {
    flexDirection: "row",
    gap: 8,
  },
  postBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 52,
    borderRadius: 14,
    marginTop: 28,
  },
  postBtnText: {
    color: "#000",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});
