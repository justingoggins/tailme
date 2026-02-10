import React, { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolate,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

interface SkeletonLoaderProps {
  count?: number;
}

function SkeletonCard() {
  const c = Colors.dark;
  const shimmer = useSharedValue(0);

  useEffect(() => {
    shimmer.value = withRepeat(withTiming(1, { duration: 1200 }), -1, true);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(shimmer.value, [0, 1], [0.3, 0.7]),
  }));

  return (
    <Animated.View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, animatedStyle]}>
      <View style={styles.row}>
        <View style={[styles.avatarSkeleton, { backgroundColor: c.surfaceLight }]} />
        <View style={styles.textCol}>
          <View style={[styles.lineSkeleton, { backgroundColor: c.surfaceLight, width: 120 }]} />
          <View style={[styles.lineSkeleton, { backgroundColor: c.surfaceLight, width: 80, height: 10 }]} />
        </View>
      </View>
      <View style={[styles.lineSkeleton, { backgroundColor: c.surfaceLight, width: "60%", marginTop: 12 }]} />
      <View style={[styles.lineSkeleton, { backgroundColor: c.surfaceLight, width: "90%", height: 20 }]} />
      <View style={[styles.lineSkeleton, { backgroundColor: c.surfaceLight, width: "40%", height: 10 }]} />
    </Animated.View>
  );
}

export function SkeletonLoader({ count = 3 }: SkeletonLoaderProps) {
  return (
    <View>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarSkeleton: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  textCol: {
    marginLeft: 10,
    gap: 6,
  },
  lineSkeleton: {
    height: 14,
    borderRadius: 6,
    marginTop: 6,
  },
});
