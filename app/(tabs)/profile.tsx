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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Ionicons, Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import { getApiUrl } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import { UserAvatar } from "@/components/UserAvatar";
import { StatChips } from "@/components/StatChips";
import { PickCard } from "@/components/PickCard";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import Colors from "@/constants/colors";

export default function ProfileScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const { user, stats, followerCount, followingCount, pickCount, refreshUser, logout } = useAuth();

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

  const handleRefresh = useCallback(async () => {
    await refreshUser();
    refetch();
  }, []);

  if (!user) return null;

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

      {stats && (stats.wins > 0 || stats.losses > 0) && (
        <View style={styles.statsChipsRow}>
          <StatChips
            wins={stats.wins}
            losses={stats.losses}
            pushes={stats.pushes}
            winRate={stats.winRate}
            roi={stats.roi}
            streak={stats.streak}
          />
        </View>
      )}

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
  statsChipsRow: {
    marginTop: 16,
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
