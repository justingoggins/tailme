import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  Platform,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiRequest, getApiUrl, queryClient } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import { useAuth } from "@/lib/auth-context";
import { UserAvatar } from "@/components/UserAvatar";
import { StatChips } from "@/components/StatChips";
import { PickCard } from "@/components/PickCard";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { SportsbookModal } from "@/components/SportsbookModal";
import Colors from "@/constants/colors";

export default function UserProfileScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user: me } = useAuth();
  const [sportsbookData, setSportsbookData] = useState<any>(null);

  const { data: profileData, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["/api/users", id],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL(`/api/users/${id}`, baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!id,
  });

  const { data: userPicks } = useQuery({
    queryKey: ["/api/users", id, "picks"],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL(`/api/users/${id}/picks`, baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id,
  });

  const followMutation = useMutation({
    mutationFn: async () => {
      if (profileData?.isFollowing) {
        await apiRequest("DELETE", `/api/follow/${id}`);
      } else {
        await apiRequest("POST", `/api/follow/${id}`);
      }
    },
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      queryClient.invalidateQueries({ queryKey: ["/api/users", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/discover/users"] });
    },
  });

  const tailMutation = useMutation({
    mutationFn: async ({ pickId, tailed }: { pickId: string; tailed: boolean }) => {
      if (tailed) {
        await apiRequest("DELETE", `/api/tail/${pickId}`);
      } else {
        await apiRequest("POST", `/api/tail/${pickId}`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", id, "picks"] });
    },
  });

  const handleTail = useCallback((pickId: string, tailed: boolean) => {
    tailMutation.mutate({ pickId, tailed });
  }, []);

  const profile = profileData;
  const picks = userPicks || [];
  const isMe = me?.id === id;

  const headerComponent = profile ? (
    <View style={styles.profileSection}>
      <View style={styles.avatarRow}>
        <UserAvatar url={profile.user.avatarUrl} name={profile.user.displayName || profile.user.username} size={72} />
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: c.text }]}>{profile.pickCount}</Text>
            <Text style={[styles.statLabel, { color: c.textSecondary }]}>Picks</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: c.text }]}>{profile.followerCount}</Text>
            <Text style={[styles.statLabel, { color: c.textSecondary }]}>Followers</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: c.text }]}>{profile.followingCount}</Text>
            <Text style={[styles.statLabel, { color: c.textSecondary }]}>Following</Text>
          </View>
        </View>
      </View>

      <View style={styles.nameSection}>
        <Text style={[styles.displayName, { color: c.text }]}>{profile.user.displayName}</Text>
        <Text style={[styles.handle, { color: c.textSecondary }]}>@{profile.user.username}</Text>
        {profile.user.bio ? (
          <Text style={[styles.bio, { color: c.textSecondary }]}>{profile.user.bio}</Text>
        ) : null}
      </View>

      {profile.stats && (profile.stats.wins > 0 || profile.stats.losses > 0) && (
        <View style={styles.statsChipsRow}>
          <StatChips
            wins={profile.stats.wins}
            losses={profile.stats.losses}
            pushes={profile.stats.pushes}
            winRate={profile.stats.winRate}
            roi={profile.stats.roi}
            streak={profile.stats.streak}
          />
        </View>
      )}

      {!isMe && (
        <Pressable
          style={[
            styles.followBtn,
            profile.isFollowing
              ? { backgroundColor: c.surfaceLight, borderColor: c.border }
              : { backgroundColor: c.accent },
          ]}
          onPress={() => followMutation.mutate()}
        >
          <Text
            style={[
              styles.followBtnText,
              { color: profile.isFollowing ? c.text : "#000" },
            ]}
          >
            {profile.isFollowing ? "Following" : "Follow"}
          </Text>
        </Pressable>
      )}

      {profile.user.isPrivate && !profile.isFollowing && !isMe && (
        <View style={styles.privateNotice}>
          <Ionicons name="lock-closed" size={20} color={c.textTertiary} />
          <Text style={[styles.privateText, { color: c.textSecondary }]}>
            This account is private. Follow to see their picks.
          </Text>
        </View>
      )}

      <View style={[styles.picksSectionHeader, { borderTopColor: c.border }]}>
        <Text style={[styles.picksTitle, { color: c.text }]}>Picks</Text>
      </View>
    </View>
  ) : null;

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
        <Text style={[styles.headerTitle, { color: c.text }]} numberOfLines={1}>
          {profile?.user.username ? `@${profile.user.username}` : "Profile"}
        </Text>
        <View style={{ width: 24 }} />
      </View>

      {isLoading ? (
        <View style={{ padding: 20 }}>
          <SkeletonLoader count={3} />
        </View>
      ) : (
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
              onTail={handleTail}
              onSportsbook={setSportsbookData}
              showUser={false}
            />
          )}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={c.accent} />
          }
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: c.textSecondary }]}>No picks yet</Text>
            </View>
          }
        />
      )}

      <SportsbookModal
        visible={!!sportsbookData}
        onClose={() => setSportsbookData(null)}
        pickData={sportsbookData}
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
  statsChipsRow: {
    marginTop: 16,
  },
  followBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "transparent",
  },
  followBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  privateNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 20,
    padding: 16,
  },
  privateText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    flex: 1,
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
  emptyContainer: {
    alignItems: "center",
    paddingTop: 40,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
});
