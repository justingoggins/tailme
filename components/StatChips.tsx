import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";

interface StatChipsProps {
  wins: number;
  losses: number;
  winRate: number;
  streak: number;
  roi?: number;
  pushes?: number;
  compact?: boolean;
}

export function StatChips({
  wins,
  losses,
  winRate,
  streak,
  roi,
  pushes,
  compact = false,
}: StatChipsProps) {
  const c = Colors.dark;

  if (compact) {
    return (
      <View style={styles.compactRow}>
        <View style={[styles.compactChip, { backgroundColor: c.surfaceLight }]}>
          <Text style={[styles.compactText, { color: c.win }]}>{wins}</Text>
          <Text style={[styles.compactDivider, { color: c.textTertiary }]}>-</Text>
          <Text style={[styles.compactText, { color: c.loss }]}>{losses}</Text>
        </View>
        {streak !== 0 && (
          <View style={[styles.compactChip, { backgroundColor: streak > 0 ? `${c.win}15` : `${c.loss}15` }]}>
            <Ionicons
              name={streak > 0 ? "flame" : "trending-down"}
              size={10}
              color={streak > 0 ? c.win : c.loss}
            />
            <Text style={[styles.compactText, { color: streak > 0 ? c.win : c.loss }]}>
              {Math.abs(streak)}
            </Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <View style={[styles.chip, { backgroundColor: c.surfaceLight }]}>
        <Text style={[styles.chipLabel, { color: c.textSecondary }]}>W-L</Text>
        <Text style={[styles.chipValue, { color: c.text }]}>
          {wins}-{losses}{pushes ? `-${pushes}` : ""}
        </Text>
      </View>

      <View style={[styles.chip, { backgroundColor: c.surfaceLight }]}>
        <Text style={[styles.chipLabel, { color: c.textSecondary }]}>Win %</Text>
        <Text style={[styles.chipValue, { color: winRate >= 0.55 ? c.win : winRate >= 0.45 ? c.push : c.loss }]}>
          {(winRate * 100).toFixed(1)}%
        </Text>
      </View>

      {roi !== undefined && (
        <View style={[styles.chip, { backgroundColor: c.surfaceLight }]}>
          <Text style={[styles.chipLabel, { color: c.textSecondary }]}>ROI</Text>
          <Text style={[styles.chipValue, { color: roi >= 0 ? c.win : c.loss }]}>
            {roi >= 0 ? "+" : ""}{roi.toFixed(1)}%
          </Text>
        </View>
      )}

      {streak !== 0 && (
        <View style={[styles.chip, { backgroundColor: streak > 0 ? `${c.win}15` : `${c.loss}15` }]}>
          <Ionicons
            name={streak > 0 ? "flame" : "trending-down"}
            size={14}
            color={streak > 0 ? c.win : c.loss}
          />
          <Text style={[styles.chipValue, { color: streak > 0 ? c.win : c.loss }]}>
            {Math.abs(streak)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  chipLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  chipValue: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  compactRow: {
    flexDirection: "row",
    gap: 4,
  },
  compactChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  compactText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  compactDivider: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
});
