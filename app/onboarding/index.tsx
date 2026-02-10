import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Platform,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import { UserAvatar } from "@/components/UserAvatar";
import Colors from "@/constants/colors";

type Step = "sports" | "follow" | "privacy";

export default function OnboardingScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const [step, setStep] = useState<Step>("sports");
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [followedUsers, setFollowedUsers] = useState<Set<string>>(new Set());
  const [isPrivate, setIsPrivate] = useState(false);
  const [suggestedUsers, setSuggestedUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const sportsList = [
    { name: "Football", icon: "american-football" as const },
    { name: "Basketball", icon: "basketball" as const },
  ];

  useEffect(() => {
    if (step === "follow") {
      loadSuggestedUsers();
    }
  }, [step]);

  const loadSuggestedUsers = async () => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL("/api/discover/users", baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setSuggestedUsers(data);
      }
    } catch {}
  };

  const toggleSport = (name: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedSports((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  const toggleFollow = async (userId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newSet = new Set(followedUsers);
    if (newSet.has(userId)) {
      newSet.delete(userId);
      try {
        await apiRequest("DELETE", `/api/follow/${userId}`);
      } catch {}
    } else {
      newSet.add(userId);
      try {
        await apiRequest("POST", `/api/follow/${userId}`);
      } catch {}
    }
    setFollowedUsers(newSet);
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      await apiRequest("PUT", "/api/profile", {
        favoriteSports: selectedSports,
        isPrivate,
        onboardingComplete: true,
      });
      await refreshUser();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (step === "sports") {
      setStep("follow");
    } else if (step === "follow") {
      setStep("privacy");
    } else {
      handleFinish();
    }
  };

  const stepIndex = step === "sports" ? 0 : step === "follow" ? 1 : 2;

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + (Platform.OS === "web" ? 67 : 10),
          },
        ]}
      >
        <View style={styles.progressRow}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={[
                styles.progressDot,
                {
                  backgroundColor: i <= stepIndex ? c.accent : c.border,
                  flex: 1,
                },
              ]}
            />
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {step === "sports" && (
          <>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              What do you follow?
            </Text>
            <Text style={[styles.stepSubtitle, { color: c.textSecondary }]}>
              Pick your favorite sports to personalize your feed
            </Text>
            <View style={styles.sportsGrid}>
              {sportsList.map((sport) => {
                const selected = selectedSports.includes(sport.name);
                return (
                  <Pressable
                    key={sport.name}
                    style={[
                      styles.sportCard,
                      {
                        backgroundColor: selected ? c.accentDim : c.surface,
                        borderColor: selected ? c.accent : c.border,
                      },
                    ]}
                    onPress={() => toggleSport(sport.name)}
                  >
                    <Ionicons
                      name={sport.icon}
                      size={32}
                      color={selected ? c.accent : c.textSecondary}
                    />
                    <Text
                      style={[
                        styles.sportName,
                        { color: selected ? c.accent : c.text },
                      ]}
                    >
                      {sport.name}
                    </Text>
                    {selected && (
                      <View style={[styles.checkBadge, { backgroundColor: c.accent }]}>
                        <Ionicons name="checkmark" size={14} color="#000" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {step === "follow" && (
          <>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              Follow top analysts
            </Text>
            <Text style={[styles.stepSubtitle, { color: c.textSecondary }]}>
              Get their picks in your feed
            </Text>
            <View style={styles.usersList}>
              {suggestedUsers.map((u) => (
                <View
                  key={u.id}
                  style={[styles.userCard, { backgroundColor: c.surface, borderColor: c.border }]}
                >
                  <UserAvatar url={u.avatarUrl} name={u.displayName || u.username} size={44} />
                  <View style={styles.userCardInfo}>
                    <Text style={[styles.userName, { color: c.text }]}>
                      {u.displayName}
                    </Text>
                    <Text style={[styles.userHandle, { color: c.textSecondary }]}>
                      @{u.username}
                    </Text>
                    {u.bio ? (
                      <Text
                        style={[styles.userBio, { color: c.textTertiary }]}
                        numberOfLines={1}
                      >
                        {u.bio}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    style={[
                      styles.followBtn,
                      followedUsers.has(u.id)
                        ? { backgroundColor: c.surfaceLight, borderColor: c.border }
                        : { backgroundColor: c.accent },
                    ]}
                    onPress={() => toggleFollow(u.id)}
                  >
                    {followedUsers.has(u.id) ? (
                      <Ionicons name="checkmark" size={16} color={c.text} />
                    ) : (
                      <Ionicons name="add" size={16} color="#000" />
                    )}
                  </Pressable>
                </View>
              ))}
            </View>
          </>
        )}

        {step === "privacy" && (
          <>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              Privacy settings
            </Text>
            <Text style={[styles.stepSubtitle, { color: c.textSecondary }]}>
              Control who sees your profile and picks
            </Text>
            <View style={styles.privacyOptions}>
              <Pressable
                style={[
                  styles.privacyCard,
                  {
                    backgroundColor: !isPrivate ? c.accentDim : c.surface,
                    borderColor: !isPrivate ? c.accent : c.border,
                  },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsPrivate(false);
                }}
              >
                <Ionicons
                  name="globe-outline"
                  size={28}
                  color={!isPrivate ? c.accent : c.textSecondary}
                />
                <View style={styles.privacyText}>
                  <Text
                    style={[styles.privacyTitle, { color: !isPrivate ? c.accent : c.text }]}
                  >
                    Public
                  </Text>
                  <Text style={[styles.privacyDesc, { color: c.textSecondary }]}>
                    Anyone can see your profile and public picks
                  </Text>
                </View>
              </Pressable>

              <Pressable
                style={[
                  styles.privacyCard,
                  {
                    backgroundColor: isPrivate ? c.accentDim : c.surface,
                    borderColor: isPrivate ? c.accent : c.border,
                  },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsPrivate(true);
                }}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={28}
                  color={isPrivate ? c.accent : c.textSecondary}
                />
                <View style={styles.privacyText}>
                  <Text
                    style={[styles.privacyTitle, { color: isPrivate ? c.accent : c.text }]}
                  >
                    Private
                  </Text>
                  <Text style={[styles.privacyDesc, { color: c.textSecondary }]}>
                    Only approved followers can see your picks
                  </Text>
                </View>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 16) },
        ]}
      >
        <Pressable
          style={({ pressed }) => [
            styles.nextButton,
            { backgroundColor: c.accent, opacity: pressed || loading ? 0.8 : 1 },
          ]}
          onPress={handleNext}
          disabled={loading}
        >
          <Text style={styles.nextButtonText}>
            {step === "privacy"
              ? loading
                ? "Getting Started..."
                : "Get Started"
              : "Continue"}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#000" />
        </Pressable>

        {step !== "sports" && (
          <Pressable
            onPress={() => {
              if (step === "follow") setStep("sports");
              else setStep("follow");
            }}
          >
            <Text style={[styles.skipText, { color: c.textSecondary }]}>Back</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    paddingHorizontal: 24,
    paddingBottom: 10,
  },
  progressRow: {
    flexDirection: "row",
    gap: 6,
  },
  progressDot: {
    height: 3,
    borderRadius: 2,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
  },
  stepTitle: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  stepSubtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    marginTop: 6,
    marginBottom: 24,
  },
  sportsGrid: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap",
  },
  sportCard: {
    flex: 1,
    minWidth: 140,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 10,
    position: "relative",
  },
  sportName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  checkBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  usersList: {
    gap: 10,
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  userCardInfo: {
    flex: 1,
    marginLeft: 12,
  },
  userName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  userHandle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 1,
  },
  userBio: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 3,
  },
  followBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  privacyOptions: {
    gap: 12,
  },
  privacyCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 14,
  },
  privacyText: {
    flex: 1,
  },
  privacyTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  privacyDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 3,
  },
  bottomBar: {
    paddingHorizontal: 24,
    paddingTop: 12,
    alignItems: "center",
    gap: 12,
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 52,
    borderRadius: 14,
    width: "100%",
    gap: 8,
  },
  nextButtonText: {
    color: "#000",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  skipText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
});
