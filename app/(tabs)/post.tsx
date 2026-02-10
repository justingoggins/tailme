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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiRequest, getApiUrl, queryClient } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import Colors from "@/constants/colors";

interface ParsedBet {
  selection: string;
  odds: number | null;
  stake: number | null;
  result: "win" | "loss" | "push" | "pending";
  raw: string;
  error?: string;
}

function parseBetText(text: string): ParsedBet[] {
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  return lines.map((line) => {
    const raw = line.trim();
    let selection = raw;
    let odds: number | null = null;
    let stake: number | null = null;
    let result: ParsedBet["result"] = "pending";
    let error: string | undefined;

    const oddsMatch = raw.match(/[,\s]([+-]\d{2,4})(?:[,\s]|$)/);
    if (oddsMatch) {
      odds = parseInt(oddsMatch[1], 10);
      selection = selection.replace(oddsMatch[0], " ").trim();
    }

    const stakeMatch = raw.match(/\$(\d+(?:\.\d{1,2})?)/);
    if (stakeMatch) {
      stake = Math.round(parseFloat(stakeMatch[1]) * 100);
      selection = selection.replace(stakeMatch[0], " ").trim();
    }

    const resultMatch = raw.match(/\b(win|loss|lose|push|pending)\b/i);
    if (resultMatch) {
      const r = resultMatch[1].toLowerCase();
      result = r === "lose" ? "loss" : (r as ParsedBet["result"]);
      selection = selection.replace(resultMatch[0], " ").trim();
    }

    selection = selection.replace(/,\s*$/, "").replace(/^\s*,/, "").replace(/\s+/g, " ").trim();

    if (!selection) error = "Could not extract selection";
    if (!odds) error = (error ? error + "; " : "") + "Could not extract odds";

    return { selection, odds, stake, result, raw, error };
  });
}

export default function PostScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<"import" | "paper">("import");
  const [importSource, setImportSource] = useState<"text_paste" | "csv" | "screenshot">("text_paste");
  const [importText, setImportText] = useState("");
  const [parsedBets, setParsedBets] = useState<ParsedBet[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [visibility, setVisibility] = useState<string>("public");
  const [isHidden, setIsHidden] = useState(false);
  const [sportsbookId, setSportsbookId] = useState<string | null>(null);
  const [sportsbooks, setSportsbooks] = useState<any[]>([]);
  const [showBookPicker, setShowBookPicker] = useState(false);
  const [importLoading, setImportLoading] = useState(false);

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

  const handleParse = () => {
    if (!importText.trim()) {
      Alert.alert("Empty Input", "Paste or type your bet data first.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const bets = parseBetText(importText);
    setParsedBets(bets);
    setShowPreview(true);
  };

  const handleConfirmImport = async () => {
    const validBets = parsedBets.filter((b) => !b.error && b.odds !== null);
    if (validBets.length === 0) {
      Alert.alert("No Valid Bets", "Fix parsing errors before importing.");
      return;
    }
    setImportLoading(true);
    try {
      const payload = {
        bets: validBets.map((b) => ({
          selection: b.selection,
          oddsAmerican: b.odds!,
          stakeAmountCents: b.stake ?? undefined,
          result: b.result,
          visibility: visibility as "public" | "followers" | "private",
          isHidden,
          importSource: importSource as "text_paste" | "csv",
          sportsbookId: sportsbookId ?? undefined,
          rawImportData: b.raw,
        })),
        importSource: importSource as "text_paste" | "csv",
      };
      await apiRequest("POST", "/api/bets/import/bulk", payload);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/discover"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bets"] });
      setImportText("");
      setParsedBets([]);
      setShowPreview(false);
      Alert.alert("Import Complete", `${validBets.length} bet${validBets.length > 1 ? "s" : ""} imported successfully.`);
    } catch (e: any) {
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

  const visibilities = [
    { value: "public", icon: "globe-outline" as const, label: "Public" },
    { value: "followers", icon: "people-outline" as const, label: "Followers" },
    { value: "private", icon: "lock-closed-outline" as const, label: "Private" },
  ];

  const importSources = [
    { value: "text_paste" as const, icon: "clipboard-outline" as const, label: "Text Paste" },
    { value: "csv" as const, icon: "document-text-outline" as const, label: "CSV" },
    { value: "screenshot" as const, icon: "camera-outline" as const, label: "Screenshot", disabled: true },
  ];

  const getResultColor = (result: string) => {
    switch (result) {
      case "win": return c.win;
      case "loss": return c.loss;
      case "push": return c.push;
      default: return c.textSecondary;
    }
  };

  const textPlaceholder = importSource === "csv"
    ? "Paste CSV data...\n\nColumn headers:\nselection, odds, stake, result, sport, date\n\ne.g.,\nChiefs -3.5, -110, 50, Win, NFL, 2025-01-15"
    : "Paste your bet details...\n\nFormat:\nTeam/Selection, Odds, Stake, Result\ne.g., Chiefs -3.5, -110, $50, Win";

  const renderImportMode = () => (
    <>
      <Text style={[styles.sectionTitle, { color: c.text }]}>Source</Text>
      <View style={styles.chipRow}>
        {importSources.map((s) => (
          <Pressable
            key={s.value}
            style={[
              styles.chip,
              {
                backgroundColor: importSource === s.value ? c.accentDim : c.surface,
                borderColor: importSource === s.value ? c.accent : c.border,
                opacity: s.disabled ? 0.4 : 1,
              },
            ]}
            onPress={() => {
              if (s.disabled) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setImportSource(s.value);
              setShowPreview(false);
              setParsedBets([]);
            }}
            disabled={s.disabled}
          >
            <Ionicons name={s.icon} size={15} color={importSource === s.value ? c.accent : c.textSecondary} />
            <Text style={[styles.chipText, { color: importSource === s.value ? c.accent : c.text }]}>
              {s.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.textAreaContainer, { backgroundColor: c.surface, borderColor: c.border }]}>
        <TextInput
          style={[styles.textArea, { color: c.text }]}
          placeholder={textPlaceholder}
          placeholderTextColor={c.textTertiary}
          value={importText}
          onChangeText={(t) => {
            setImportText(t);
            if (showPreview) {
              setShowPreview(false);
              setParsedBets([]);
            }
          }}
          multiline
          numberOfLines={8}
          textAlignVertical="top"
        />
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.parseBtn,
          { backgroundColor: c.accent, opacity: pressed ? 0.85 : 1 },
        ]}
        onPress={handleParse}
      >
        <Feather name="zap" size={16} color="#000" />
        <Text style={styles.parseBtnText}>Parse & Preview</Text>
      </Pressable>

      {showPreview && parsedBets.length > 0 && (
        <View style={styles.previewSection}>
          <View style={styles.previewHeader}>
            <Text style={[styles.sectionTitle, { color: c.text, marginTop: 0, marginBottom: 0 }]}>
              Preview
            </Text>
            <Text style={[styles.previewCount, { color: c.textSecondary }]}>
              {parsedBets.filter((b) => !b.error).length}/{parsedBets.length} valid
            </Text>
          </View>

          {parsedBets.map((bet, i) => (
            <View
              key={i}
              style={[
                styles.betCard,
                {
                  backgroundColor: c.card,
                  borderColor: bet.error ? c.danger : c.border,
                  borderLeftColor: bet.error ? c.danger : getResultColor(bet.result),
                },
              ]}
            >
              <View style={styles.betCardRow}>
                <Text style={[styles.betSelection, { color: c.text }]} numberOfLines={1}>
                  {bet.selection || "Unknown"}
                </Text>
                <Text style={[styles.betResult, { color: getResultColor(bet.result) }]}>
                  {bet.result.toUpperCase()}
                </Text>
              </View>
              <View style={styles.betCardRow}>
                <View style={styles.betDetailChips}>
                  {bet.odds !== null && (
                    <View style={[styles.betDetailChip, { backgroundColor: c.surface }]}>
                      <Text style={[styles.betDetailText, { color: c.textSecondary }]}>
                        {bet.odds > 0 ? "+" : ""}{bet.odds}
                      </Text>
                    </View>
                  )}
                  {bet.stake !== null && (
                    <View style={[styles.betDetailChip, { backgroundColor: c.surface }]}>
                      <Text style={[styles.betDetailText, { color: c.textSecondary }]}>
                        ${(bet.stake / 100).toFixed(0)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              {bet.error && (
                <View style={styles.betErrorRow}>
                  <Ionicons name="warning-outline" size={13} color={c.danger} />
                  <Text style={[styles.betErrorText, { color: c.danger }]}>{bet.error}</Text>
                </View>
              )}
            </View>
          ))}

          <Pressable
            style={({ pressed }) => [
              styles.confirmBtn,
              {
                backgroundColor: c.accent,
                opacity: pressed || importLoading ? 0.8 : 1,
              },
            ]}
            onPress={handleConfirmImport}
            disabled={importLoading}
          >
            <Ionicons name="checkmark-circle-outline" size={18} color="#000" />
            <Text style={styles.confirmBtnText}>
              {importLoading ? "Importing..." : "Confirm Import"}
            </Text>
          </Pressable>
        </View>
      )}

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
              mode === "import" && { backgroundColor: c.accent },
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setMode("import");
            }}
          >
            <Feather name="download" size={14} color={mode === "import" ? "#000" : c.textSecondary} />
            <Text style={[styles.segmentText, { color: mode === "import" ? "#000" : c.textSecondary }]}>
              Import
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
        {mode === "import" ? renderImportMode() : renderPaperMode()}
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
  textAreaContainer: {
    borderWidth: 1,
    borderRadius: 12,
    marginTop: 16,
    padding: 14,
    minHeight: 170,
  },
  textArea: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
    flex: 1,
    minHeight: 150,
  },
  parseBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 12,
    marginTop: 14,
  },
  parseBtnText: {
    color: "#000",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  previewSection: {
    marginTop: 20,
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  previewCount: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  betCard: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  betCardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  betSelection: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
    marginRight: 8,
  },
  betResult: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  betDetailChips: {
    flexDirection: "row",
    gap: 6,
  },
  betDetailChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  betDetailText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  betErrorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  betErrorText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 14,
    marginTop: 12,
  },
  confirmBtnText: {
    color: "#000",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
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
