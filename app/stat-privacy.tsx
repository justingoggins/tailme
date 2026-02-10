import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, Switch, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import Colors from "@/constants/colors";

interface StatPrivacySettings {
  showWinRate: boolean;
  showROI: boolean;
  showNetPnL: boolean;
  showCharts: boolean;
  showVolume: boolean;
  showBreakdown: boolean;
  showAvgOdds: boolean;
  showAvgStake: boolean;
  excludeHiddenBets: boolean;
}

const defaultSettings: StatPrivacySettings = {
  showWinRate: true,
  showROI: true,
  showNetPnL: true,
  showCharts: true,
  showVolume: true,
  showBreakdown: true,
  showAvgOdds: true,
  showAvgStake: true,
  excludeHiddenBets: true,
};

const visibleStatsItems: { key: keyof StatPrivacySettings; label: string }[] = [
  { key: "showWinRate", label: "Show Win Rate" },
  { key: "showROI", label: "Show ROI" },
  { key: "showNetPnL", label: "Show Net P&L" },
  { key: "showCharts", label: "Show Charts" },
  { key: "showVolume", label: "Show Volume" },
  { key: "showBreakdown", label: "Show Breakdown" },
  { key: "showAvgOdds", label: "Show Avg Odds" },
  { key: "showAvgStake", label: "Show Avg Stake" },
];

export default function StatPrivacyScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<StatPrivacySettings>(defaultSettings);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL("/api/stat-privacy", baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setSettings({ ...defaultSettings, ...data });
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (key: keyof StatPrivacySettings, value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const updated = { ...settings, [key]: value };
    setSettings(updated);

    try {
      await apiRequest("PUT", "/api/stat-privacy", updated);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      setSettings(settings);
      Alert.alert("Error", e.message || "Failed to save setting.");
    }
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
        <Text style={[styles.headerTitle, { color: c.text }]}>Stat Privacy</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>VISIBLE STATS</Text>

        <View style={[styles.fieldGroup, { backgroundColor: c.surface, borderColor: c.border }]}>
          {visibleStatsItems.map((item, index) => (
            <View
              key={item.key}
              style={[
                styles.switchRow,
                index < visibleStatsItems.length - 1 && {
                  borderBottomWidth: 0.5,
                  borderBottomColor: c.border,
                },
              ]}
            >
              <View style={styles.switchInfo}>
                <Text style={[styles.switchLabel, { color: c.text }]}>{item.label}</Text>
              </View>
              <Switch
                value={settings[item.key]}
                onValueChange={(v) => handleToggle(item.key, v)}
                trackColor={{ false: c.border, true: c.accent }}
                thumbColor="#fff"
              />
            </View>
          ))}
        </View>

        <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>PROTECTED BETS</Text>

        <View style={[styles.fieldGroup, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.switchRow}>
            <View style={styles.switchInfo}>
              <Text style={[styles.switchLabel, { color: c.text }]}>
                Exclude Hidden Bets from Public Stats
              </Text>
              <Text style={[styles.switchDesc, { color: c.textSecondary }]}>
                Hidden bets won't affect the stats other users see
              </Text>
            </View>
            <Switch
              value={settings.excludeHiddenBets}
              onValueChange={(v) => handleToggle("excludeHiddenBets", v)}
              trackColor={{ false: c.border, true: c.accent }}
              thumbColor="#fff"
            />
          </View>
        </View>
      </ScrollView>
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
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 6,
  },
  fieldGroup: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 20,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  switchInfo: {
    flex: 1,
  },
  switchLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  switchDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
});
