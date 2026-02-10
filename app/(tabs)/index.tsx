import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { apiRequest, getApiUrl, queryClient } from "@/lib/query-client";
import { fetch as expoFetch } from "expo/fetch";
import { PickCard } from "@/components/PickCard";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { SportsbookModal } from "@/components/SportsbookModal";
import Colors from "@/constants/colors";

export default function FeedScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const [sportsbookData, setSportsbookData] = useState<any>(null);

  const { data: feedData, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["/api/feed"],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL("/api/feed", baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load feed");
      return res.json();
    },
    staleTime: 30000,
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
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tailboard"] });
    },
  });

  const handleTail = useCallback((pickId: string, tailed: boolean) => {
    tailMutation.mutate({ pickId, tailed });
  }, []);

  const tailAsPaperMutation = useMutation({
    mutationFn: async ({ pickId }: { pickId: string }) => {
      await apiRequest("POST", `/api/tail-as-paper/${pickId}`, { visibility: "public" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tailboard"] });
      Alert.alert("Tailed as Paper", "This pick has been added to your paper picks.");
    },
    onError: (e: any) => {
      Alert.alert("Error", e.message || "Failed to tail as paper.");
    },
  });

  const handleTailAsPaper = useCallback((pickId: string) => {
    tailAsPaperMutation.mutate({ pickId });
  }, []);

  const renderItem = useCallback(({ item }: { item: any }) => (
    <PickCard
      pick={item.pick}
      user={item.user}
      game={item.game}
      league={item.league}
      stats={item.stats}
      tailCount={item.tailCount}
      tailed={item.tailed}
      onTail={handleTail}
      onTailAsPaper={handleTailAsPaper}
      onSportsbook={setSportsbookData}
      bet={item.bet}
    />
  ), [handleTail, handleTailAsPaper]);

  const feed = feedData || [];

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
        <Text style={[styles.headerTitle, { color: c.text }]}>Following</Text>
      </View>

      {isLoading ? (
        <SkeletonLoader count={4} />
      ) : (
        <FlatList
          data={feed}
          keyExtractor={(item) => item.pick.id}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={c.accent}
            />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={48} color={c.textTertiary} />
              <Text style={[styles.emptyTitle, { color: c.text }]}>
                Your feed is empty
              </Text>
              <Text style={[styles.emptyText, { color: c.textSecondary }]}>
                Follow analysts to see their picks here
              </Text>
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
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 0.5,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  listContent: {
    paddingTop: 12,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    paddingHorizontal: 40,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
