import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Platform,
  Pressable,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { apiRequest, getApiUrl, queryClient } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import { PickCard } from "@/components/PickCard";
import { UserAvatar } from "@/components/UserAvatar";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { SportsbookModal } from "@/components/SportsbookModal";
import Colors from "@/constants/colors";

export default function DiscoverScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const [sportsbookData, setSportsbookData] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [tab, setTab] = useState<"picks" | "users">("picks");

  const { data: discoverData, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["/api/discover"],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL("/api/discover", baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 30000,
  });

  const { data: suggestedUsers } = useQuery({
    queryKey: ["/api/discover/users"],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL("/api/discover/users", baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 60000,
  });

  const { data: searchResults } = useQuery({
    queryKey: ["/api/search", searchQuery],
    queryFn: async () => {
      if (searchQuery.length < 2) return [];
      const baseUrl = getApiUrl();
      const url = new URL(`/api/search?q=${encodeURIComponent(searchQuery)}`, baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: searchQuery.length >= 2,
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
      queryClient.invalidateQueries({ queryKey: ["/api/discover"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tailboard"] });
    },
  });

  const followMutation = useMutation({
    mutationFn: async (userId: string) => {
      await apiRequest("POST", `/api/follow/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/discover/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
    },
  });

  const handleTail = useCallback((pickId: string, tailed: boolean) => {
    tailMutation.mutate({ pickId, tailed });
  }, []);

  const picks = discoverData || [];
  const users = suggestedUsers || [];
  const showSearch = searchQuery.length >= 2;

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
        <Text style={[styles.headerTitle, { color: c.text }]}>Discover</Text>
        <View style={[styles.searchBar, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Ionicons name="search" size={16} color={c.textTertiary} />
          <TextInput
            style={[styles.searchInput, { color: c.text }]}
            placeholder="Search users..."
            placeholderTextColor={c.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={c.textTertiary} />
            </Pressable>
          )}
        </View>

        {!showSearch && (
          <View style={styles.tabRow}>
            <Pressable
              style={[styles.tabBtn, tab === "picks" && { borderBottomColor: c.accent, borderBottomWidth: 2 }]}
              onPress={() => setTab("picks")}
            >
              <Text style={[styles.tabText, { color: tab === "picks" ? c.accent : c.textSecondary }]}>
                Trending
              </Text>
            </Pressable>
            <Pressable
              style={[styles.tabBtn, tab === "users" && { borderBottomColor: c.accent, borderBottomWidth: 2 }]}
              onPress={() => setTab("users")}
            >
              <Text style={[styles.tabText, { color: tab === "users" ? c.accent : c.textSecondary }]}>
                Analysts
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {showSearch ? (
        <FlatList
          data={searchResults || []}
          keyExtractor={(item: any) => item.id}
          renderItem={({ item }: { item: any }) => (
            <Pressable
              style={[styles.userItem, { borderBottomColor: c.border }]}
              onPress={() => router.push({ pathname: "/user/[id]", params: { id: item.id } })}
            >
              <UserAvatar url={item.avatarUrl} name={item.displayName || item.username} size={44} />
              <View style={styles.userItemInfo}>
                <Text style={[styles.userItemName, { color: c.text }]}>
                  {item.displayName}
                </Text>
                <Text style={[styles.userItemHandle, { color: c.textSecondary }]}>
                  @{item.username}
                </Text>
              </View>
            </Pressable>
          )}
          contentContainerStyle={{ paddingBottom: 100 }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: c.textSecondary }]}>No users found</Text>
            </View>
          }
        />
      ) : tab === "picks" ? (
        isLoading ? (
          <SkeletonLoader count={4} />
        ) : (
          <FlatList
            data={picks}
            keyExtractor={(item: any) => item.pick.id}
            renderItem={({ item }: { item: any }) => (
              <PickCard
                pick={item.pick}
                user={item.user}
                game={item.game}
                league={item.league}
                stats={item.stats}
                tailCount={item.tailCount}
                tailed={item.tailed}
                onTail={handleTail}
                onSportsbook={setSportsbookData}
              />
            )}
            refreshControl={
              <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={c.accent} />
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="compass-outline" size={48} color={c.textTertiary} />
                <Text style={[styles.emptyTitle, { color: c.text }]}>Nothing trending yet</Text>
              </View>
            }
          />
        )
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item: any) => item.id}
          renderItem={({ item }: { item: any }) => (
            <View style={[styles.analystCard, { backgroundColor: c.card, borderColor: c.border }]}>
              <Pressable
                style={styles.analystTop}
                onPress={() => router.push({ pathname: "/user/[id]", params: { id: item.id } })}
              >
                <UserAvatar url={item.avatarUrl} name={item.displayName || item.username} size={48} />
                <View style={styles.analystInfo}>
                  <Text style={[styles.analystName, { color: c.text }]}>{item.displayName}</Text>
                  <Text style={[styles.analystHandle, { color: c.textSecondary }]}>@{item.username}</Text>
                  {item.bio ? (
                    <Text style={[styles.analystBio, { color: c.textTertiary }]} numberOfLines={2}>
                      {item.bio}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
              <View style={styles.analystBottom}>
                <Text style={[styles.followerCount, { color: c.textSecondary }]}>
                  {item.followerCount} followers
                </Text>
                <Pressable
                  style={[styles.followButton, { backgroundColor: c.accent }]}
                  onPress={() => followMutation.mutate(item.id)}
                >
                  <Ionicons name="add" size={14} color="#000" />
                  <Text style={styles.followButtonText}>Follow</Text>
                </Pressable>
              </View>
            </View>
          )}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={c.accent} />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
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
    paddingHorizontal: 20,
    paddingBottom: 0,
    borderBottomWidth: 0.5,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  tabRow: {
    flexDirection: "row",
    gap: 20,
  },
  tabBtn: {
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  tabText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  listContent: {
    paddingTop: 12,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: "center",
    paddingTop: 80,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  userItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
  },
  userItemInfo: {
    marginLeft: 12,
  },
  userItemName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  userItemHandle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  analystCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  analystTop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  analystInfo: {
    flex: 1,
    marginLeft: 12,
  },
  analystName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  analystHandle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 1,
  },
  analystBio: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 4,
    lineHeight: 18,
  },
  analystBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 10,
  },
  followerCount: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  followButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  followButtonText: {
    color: "#000",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
