import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  FlatList,
  Linking,
} from "react-native";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { fetch } from "expo/fetch";

interface SportsbookModalProps {
  visible: boolean;
  onClose: () => void;
  pickData: any;
}

export function SportsbookModal({ visible, onClose, pickData }: SportsbookModalProps) {
  const c = Colors.dark;
  const [sportsbooks, setSportsbooks] = useState<any[]>([]);

  useEffect(() => {
    if (visible) {
      loadSportsbooks();
    }
  }, [visible]);

  const loadSportsbooks = async () => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL("/api/sportsbooks", baseUrl);
      const res = await fetch(url.toString(), { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setSportsbooks(data);
      }
    } catch {}
  };

  const handleOpen = (book: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Linking.openURL(book.deepLinkTemplate);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: c.surface }]}>
          <View style={[styles.header, { borderBottomColor: c.border }]}>
            <Text style={[styles.title, { color: c.text }]}>Open in Sportsbook</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={24} color={c.textSecondary} />
            </Pressable>
          </View>

          <View style={[styles.disclaimer, { backgroundColor: c.accentDim }]}>
            <Ionicons name="information-circle-outline" size={18} color={c.accent} />
            <Text style={[styles.disclaimerText, { color: c.accent }]}>
              TailMe does not accept wagers, place bets, or handle funds. This will open an external app.
            </Text>
          </View>

          {pickData && (
            <View style={[styles.pickSummary, { borderColor: c.border }]}>
              <Text style={[styles.pickLabel, { color: c.textSecondary }]}>Your pick:</Text>
              <Text style={[styles.pickSelection, { color: c.text }]}>
                {pickData.pick?.selection}
              </Text>
              <Text style={[styles.pickGame, { color: c.textTertiary }]}>
                {pickData.game?.awayTeam} @ {pickData.game?.homeTeam}
              </Text>
            </View>
          )}

          <FlatList
            data={sportsbooks}
            keyExtractor={(item) => item.id}
            scrollEnabled={sportsbooks.length > 4}
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [
                  styles.bookItem,
                  { backgroundColor: pressed ? c.surfaceLight : "transparent", borderColor: c.border },
                ]}
                onPress={() => handleOpen(item)}
              >
                <View style={[styles.bookIcon, { backgroundColor: c.surfaceLight }]}>
                  <Ionicons name="open-outline" size={20} color={c.accent} />
                </View>
                <Text style={[styles.bookName, { color: c.text }]}>{item.name}</Text>
                <Feather name="external-link" size={16} color={c.textTertiary} />
              </Pressable>
            )}
            ItemSeparatorComponent={() => <View style={{ height: 2 }} />}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  container: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
  },
  disclaimer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
  },
  disclaimerText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    flex: 1,
    lineHeight: 18,
  },
  pickSummary: {
    margin: 16,
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
  pickLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginBottom: 4,
  },
  pickSelection: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  pickGame: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  bookItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  bookIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  bookName: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },
});
