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
  Switch,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { apiRequest, getApiUrl, queryClient } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import Colors from "@/constants/colors";

export default function PostScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<"screenshot" | "paper">("screenshot");

  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);
  const [ssSelection, setSsSelection] = useState("");
  const [ssOdds, setSsOdds] = useState("");
  const [ssStake, setSsStake] = useState("");
  const [ssResult, setSsResult] = useState<string>("pending");
  const [ssMarketType, setSsMarketType] = useState<string>("moneyline");
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const [visibility, setVisibility] = useState<string>("public");
  const [isHidden, setIsHidden] = useState(false);
  const [sportsbookId, setSportsbookId] = useState<string | null>(null);
  const [sportsbooks, setSportsbooks] = useState<any[]>([]);
  const [showBookPicker, setShowBookPicker] = useState(false);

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
  const [paperVisibility, setPaperVisibility] = useState<string>("public");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"game" | "details">("game");

  useEffect(() => {
    loadSports();
    loadSportsbooks();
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
      const res = await expoFetch(new URL(`/api/leagues?sportId=${sportId}`, baseUrl).toString(), { credentials: "include" });
      if (res.ok) setLeagues(await res.json());
    } catch {}
  };

  const loadGames = async (leagueId: string) => {
    try {
      const baseUrl = getApiUrl();
      const res = await expoFetch(new URL(`/api/games?leagueId=${leagueId}&upcoming=true`, baseUrl).toString(), { credentials: "include" });
      if (res.ok) setGames(await res.json());
    } catch {}
  };

  const loadSportsbooks = async () => {
    try {
      const baseUrl = getApiUrl();
      const res = await expoFetch(new URL("/api/sportsbooks", baseUrl).toString(), { credentials: "include" });
      if (res.ok) setSportsbooks(await res.json());
    } catch {}
  };

  const pickImage = async (useCamera: boolean) => {
    if (useCamera) {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Camera access is required to take photos.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets[0]) {
        setScreenshotUri(result.assets[0].uri);
        setImportError(null);
      }
    } else {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets[0]) {
        setScreenshotUri(result.assets[0].uri);
        setImportError(null);
      }
    }
  };

  const handleScreenshotImport = async () => {
    if (!ssSelection.trim() || !ssOdds.trim()) {
      Alert.alert("Missing Info", "Please fill in the selection and odds.");
      return;
    }
    const oddsNum = parseInt(ssOdds);
    if (isNaN(oddsNum)) {
      Alert.alert("Invalid Odds", "Enter valid American odds (e.g., -110 or +150).");
      return;
    }
    setImportLoading(true);
    setImportError(null);
    try {
      const stakeCents = ssStake ? Math.round(parseFloat(ssStake) * 100) : undefined;
      await apiRequest("POST", "/api/bets/import", {
        selection: ssSelection.trim(),
        oddsAmerican: oddsNum,
        stakeAmountCents: stakeCents,
        result: ssResult,
        marketType: ssMarketType,
        visibility: visibility as "public" | "followers" | "private",
        isHidden,
        importSource: "screenshot",
        sportsbookId: sportsbookId ?? undefined,
        rawImportData: screenshotUri || undefined,
        confidence: 3,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/discover"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bets"] });
      setScreenshotUri(null);
      setSsSelection("");
      setSsOdds("");
      setSsStake("");
      setSsResult("pending");
      setSsMarketType("moneyline");
      Alert.alert("Import Complete", "Your bet has been posted!");
    } catch (e: any) {
      setImportError(e.message || "Import failed. Please try again.");
      Alert.alert("Import Failed", e.message || "Something went wrong.");
    } finally {
      setImportLoading(false);
    }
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
        visibility: paperVisibility,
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

  const resultOptions = [
    { value: "pending", label: "Pending" },
    { value: "win", label: "Win" },
    { value: "loss", label: "Loss" },
    { value: "push", label: "Push" },
  ];

  const visibilities = [
    { value: "public", icon: "globe-outline" as const, label: "Public" },
    { value: "followers", icon: "people-outline" as const, label: "Followers" },
    { value: "private", icon: "lock-closed-outline" as const, label: "Private" },
  ];

  const getResultColor = (result: string) => {
    switch (result) {
      case "win": return c.win;
      case "loss": return c.loss;
      case "push": return c.push;
      default: return c.textSecondary;
    }
  };

  const renderScreenshotMode = () => (
    <>
      {!screenshotUri ? (
        <>
          <Text style={[styles.sectionTitle, { color: c.text }]}>Capture Your Bet</Text>
          <View style={styles.captureRow}>
            <Pressable
              style={({ pressed }) => [
                styles.captureCard,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              onPress={() => pickImage(true)}
            >
              <View style={[styles.captureIconWrap, { backgroundColor: c.accentDim }]}>
                <Ionicons name="camera" size={28} color={c.accent} />
              </View>
              <Text style={[styles.captureLabel, { color: c.text }]}>Take Photo</Text>
              <Text style={[styles.captureSub, { color: c.textTertiary }]}>Use camera</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.captureCard,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              onPress={() => pickImage(false)}
            >
              <View style={[styles.captureIconWrap, { backgroundColor: c.secondaryDim }]}>
                <Ionicons name="image" size={28} color={c.secondary} />
              </View>
              <Text style={[styles.captureLabel, { color: c.text }]}>Upload Screenshot</Text>
              <Text style={[styles.captureSub, { color: c.textTertiary }]}>From gallery</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <View style={styles.previewHeader}>
            <Text style={[styles.sectionTitle, { color: c.text, marginTop: 0, marginBottom: 0 }]}>
              Screenshot
            </Text>
            <Pressable onPress={() => setScreenshotUri(null)}>
              <Ionicons name="close-circle" size={22} color={c.textSecondary} />
            </Pressable>
          </View>
          <View style={[styles.previewContainer, { borderColor: c.border }]}>
            <Image
              source={{ uri: screenshotUri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          </View>

          <Text style={[styles.sectionTitle, { color: c.text }]}>Selection</Text>
          <View style={[styles.inputContainer, { backgroundColor: c.surface, borderColor: c.border }]}>
            <TextInput
              style={[styles.input, { color: c.text }]}
              placeholder="e.g., Chiefs -3.5"
              placeholderTextColor={c.textTertiary}
              value={ssSelection}
              onChangeText={setSsSelection}
            />
          </View>

          <Text style={[styles.sectionTitle, { color: c.text }]}>Odds (American)</Text>
          <View style={[styles.inputContainer, { backgroundColor: c.surface, borderColor: c.border }]}>
            <TextInput
              style={[styles.input, { color: c.text }]}
              placeholder="e.g., -110 or +150"
              placeholderTextColor={c.textTertiary}
              value={ssOdds}
              onChangeText={setSsOdds}
              keyboardType="numeric"
            />
          </View>

          <Text style={[styles.sectionTitle, { color: c.text }]}>Stake ($)</Text>
          <View style={[styles.inputContainer, { backgroundColor: c.surface, borderColor: c.border }]}>
            <TextInput
              style={[styles.input, { color: c.text }]}
              placeholder="e.g., 50"
              placeholderTextColor={c.textTertiary}
              value={ssStake}
              onChangeText={setSsStake}
              keyboardType="numeric"
            />
          </View>

          <Text style={[styles.sectionTitle, { color: c.text }]}>Result</Text>
          <View style={styles.chipRow}>
            {resultOptions.map((r) => (
              <Pressable
                key={r.value}
                style={[
                  styles.chip,
                  {
                    backgroundColor: ssResult === r.value ? (r.value === "pending" ? c.accentDim : `${getResultColor(r.value)}22`) : c.surface,
                    borderColor: ssResult === r.value ? getResultColor(r.value) : c.border,
                  },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSsResult(r.value);
                }}
              >
                <Text style={[styles.chipText, { color: ssResult === r.value ? getResultColor(r.value) : c.text }]}>
                  {r.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: c.text }]}>Market Type</Text>
          <View style={styles.chipRow}>
            {markets.map((m) => (
              <Pressable
                key={m.value}
                style={[
                  styles.chip,
                  {
                    backgroundColor: ssMarketType === m.value ? c.accentDim : c.surface,
                    borderColor: ssMarketType === m.value ? c.accent : c.border,
                  },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSsMarketType(m.value);
                }}
              >
                <Text style={[styles.chipText, { color: ssMarketType === m.value ? c.accent : c.text }]}>
                  {m.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={[styles.optionsSection, { borderTopColor: c.border }]}>
            <Text style={[styles.sectionTitle, { color: c.text }]}>Options</Text>

            <Text style={[styles.optionLabel, { color: c.textSecondary }]}>Visibility</Text>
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

            <View style={[styles.toggleRow, { borderColor: c.border }]}>
              <View style={styles.toggleInfo}>
                <Ionicons name="eye-off-outline" size={18} color={c.textSecondary} />
                <View style={styles.toggleTextCol}>
                  <Text style={[styles.toggleLabel, { color: c.text }]}>Hidden bet</Text>
                  <Text style={[styles.toggleSub, { color: c.textTertiary }]}>
                    Hidden bets won't appear on your public feed or affect public stats
                  </Text>
                </View>
              </View>
              <Switch
                value={isHidden}
                onValueChange={setIsHidden}
                trackColor={{ false: c.border, true: c.accentDim }}
                thumbColor={isHidden ? c.accent : c.textTertiary}
              />
            </View>

            {sportsbooks.length > 0 && (
              <>
                <Text style={[styles.optionLabel, { color: c.textSecondary, marginTop: 16 }]}>Sportsbook</Text>
                <Pressable
                  style={[styles.dropdownBtn, { backgroundColor: c.surface, borderColor: c.border }]}
                  onPress={() => setShowBookPicker(!showBookPicker)}
                >
                  <MaterialCommunityIcons name="bookshelf" size={16} color={c.textSecondary} />
                  <Text style={[styles.dropdownText, { color: sportsbookId ? c.text : c.textTertiary }]}>
                    {sportsbookId
                      ? sportsbooks.find((s) => s.id === sportsbookId)?.name ?? "Selected"
                      : "Select sportsbook (optional)"}
                  </Text>
                  <Ionicons name={showBookPicker ? "chevron-up" : "chevron-down"} size={16} color={c.textSecondary} />
                </Pressable>
                {showBookPicker && (
                  <View style={[styles.pickerList, { backgroundColor: c.surface, borderColor: c.border }]}>
                    <Pressable
                      style={[styles.pickerItem, { borderBottomColor: c.border }]}
                      onPress={() => { setSportsbookId(null); setShowBookPicker(false); }}
                    >
                      <Text style={[styles.pickerItemText, { color: c.textSecondary }]}>None</Text>
                    </Pressable>
                    {sportsbooks.map((sb) => (
                      <Pressable
                        key={sb.id}
                        style={[styles.pickerItem, { borderBottomColor: c.border }]}
                        onPress={() => { setSportsbookId(sb.id); setShowBookPicker(false); }}
                      >
                        <Text style={[styles.pickerItemText, { color: sportsbookId === sb.id ? c.accent : c.text }]}>
                          {sb.name}
                        </Text>
                        {sportsbookId === sb.id && <Ionicons name="checkmark" size={16} color={c.accent} />}
                      </Pressable>
                    ))}
                  </View>
                )}
              </>
            )}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.confirmBtn,
              {
                backgroundColor: c.accent,
                opacity: pressed || importLoading ? 0.8 : 1,
              },
            ]}
            onPress={handleScreenshotImport}
            disabled={importLoading}
          >
            <Ionicons name="checkmark-circle-outline" size={18} color="#000" />
            <Text style={styles.confirmBtnText}>
              {importLoading ? "Importing..." : "Post Import"}
            </Text>
          </Pressable>

          {importError && (
            <Pressable
              style={({ pressed }) => [
                styles.retryBtn,
                {
                  borderColor: c.warning,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              onPress={handleScreenshotImport}
            >
              <Ionicons name="refresh" size={18} color={c.warning} />
              <Text style={[styles.retryBtnText, { color: c.warning }]}>Retry</Text>
            </Pressable>
          )}
        </>
      )}

      <Text style={[styles.disclaimer, { color: c.textTertiary }]}>
        TailMe does not place bets or handle funds. All wagers are placed directly through your sportsbook.
      </Text>
    </>
  );

  const renderPaperMode = () => (
    <>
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
                <Text style={[styles.chipText, { color: selectedSport?.id === s.id ? c.accent : c.text }]}>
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
                    <Text style={[styles.chipText, { color: selectedLeague?.id === l.id ? c.accent : c.text }]}>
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
              <Ionicons name="swap-horizontal-outline" size={20} color={c.accent} />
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
                    backgroundColor: paperVisibility === v.value ? c.accentDim : c.surface,
                    borderColor: paperVisibility === v.value ? c.accent : c.border,
                  },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setPaperVisibility(v.value);
                }}
              >
                <Ionicons name={v.icon} size={14} color={paperVisibility === v.value ? c.accent : c.textSecondary} />
                <Text style={[styles.chipText, { color: paperVisibility === v.value ? c.accent : c.text }]}>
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
    </>
  );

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
        <Text style={[styles.headerTitle, { color: c.text }]}>Track</Text>
        <View style={[styles.segmentControl, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Pressable
            style={[
              styles.segmentBtn,
              mode === "screenshot" && { backgroundColor: c.accent },
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setMode("screenshot");
            }}
          >
            <Feather name="camera" size={14} color={mode === "screenshot" ? "#000" : c.textSecondary} />
            <Text style={[styles.segmentText, { color: mode === "screenshot" ? "#000" : c.textSecondary }]}>
              Screenshot
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.segmentBtn,
              mode === "paper" && { backgroundColor: c.accent },
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setMode("paper");
            }}
          >
            <Feather name="edit-3" size={14} color={mode === "paper" ? "#000" : c.textSecondary} />
            <Text style={[styles.segmentText, { color: mode === "paper" ? "#000" : c.textSecondary }]}>
              Paper Pick
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {mode === "screenshot" ? renderScreenshotMode() : renderPaperMode()}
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
    gap: 14,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  segmentControl: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  segmentText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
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
  captureRow: {
    flexDirection: "row",
    gap: 12,
  },
  captureCard: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  captureIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  captureLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  captureSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 18,
    marginBottom: 10,
  },
  previewContainer: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
  },
  previewImage: {
    width: "100%",
    height: 200,
    borderRadius: 14,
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
  optionsSection: {
    marginTop: 24,
    paddingTop: 20,
    borderTopWidth: 0.5,
  },
  optionLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 8,
    marginTop: 4,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  toggleInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    flex: 1,
    marginRight: 12,
  },
  toggleTextCol: {
    flex: 1,
  },
  toggleLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  toggleSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
    lineHeight: 16,
  },
  dropdownBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
  },
  dropdownText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  pickerList: {
    borderWidth: 1,
    borderRadius: 10,
    marginTop: 4,
    overflow: "hidden",
  },
  pickerItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  pickerItemText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 14,
    marginTop: 24,
  },
  confirmBtnText: {
    color: "#000",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 12,
    marginTop: 12,
    borderWidth: 1.5,
  },
  retryBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  disclaimer: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    marginTop: 24,
    lineHeight: 16,
    paddingHorizontal: 10,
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
