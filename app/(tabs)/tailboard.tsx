import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Platform,
  Pressable,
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

export default function TailboardScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const [settled, setSettled] = useState(false);
  const [sportsbookData, setSportsbookData] = useState<any>(null);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["/api/tailboard", settled ? "settled" : "upcoming"],
    queryFn: async () => {
      const baseUrl = getApiUrl();
      const url = new URL(`/api/tailboard?settled=${settled}`, baseUrl);
      const res = await expoFetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 30000,
  });

  const untailMutation = useMutation({
    mutationFn: async (pickId: string) => {
      await apiRequest("DELETE", `/api/tail/${pickId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tailboard"] });
    },
  });

  const handleTail = useCallback((pickId: string, tailed: boolean) => {
    if (tailed) {
      untailMutation.mutate(pickId);
    }
  }, []);

  const picks = data || [];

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
        <Text style={[styles.headerTitle, { color: c.text }]}>Tailboard</Text>
        <View style={styles.filterRow}>
          <Pressable
            style={[
              styles.filterBtn,
              {
                backgroundColor: !settled ? c.accentDim : c.surface,
                borderColor: !settled ? c.accent : c.border,
              },
            ]}
            onPress={() => setSettled(false)}
          >
            <Text style={[styles.filterText, { color: !settled ? c.accent : c.textSecondary }]}>
              Upcoming
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.filterBtn,
              {
                backgroundColor: settled ? c.accentDim : c.surface,
                borderColor: settled ? c.accent : c.border,
              },
            ]}
            onPress={() => setSettled(true)}
          >
            <Text style={[styles.filterText, { color: settled ? c.accent : c.textSecondary }]}>
              Settled
            </Text>
          </Pressable>
        </View>
      </View>

      {isLoading ? (
        <SkeletonLoader count={3} />
      ) : (
        <FlatList
          data={picks}
          keyExtractor={(item: any) => item.tail?.id || item.pick.id}
          renderItem={({ item }: { item: any }) => (
            <PickCard
              pick={item.pick}
              user={item.user}
              game={item.game}
              league={item.league}
              stats={item.stats}
              tailCount={item.tailCount}
              tailed={true}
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
              <Ionicons name="bookmark-outline" size={48} color={c.textTertiary} />
              <Text style={[styles.emptyTitle, { color: c.text }]}>
                {settled ? "No settled tails" : "No tailed picks"}
              </Text>
              <Text style={[styles.emptyText, { color: c.textSecondary }]}>
                {settled
                  ? "Settled picks you've tailed will appear here"
                  : "Tap the Tail button on picks to save them here"}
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
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  listContent: {
    paddingTop: 12,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: "center",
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
