import React from "react";
import { Pressable, Text, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

interface TailButtonProps {
  tailed: boolean;
  tailCount: number;
  onPress: () => void;
}

export function TailButton({ tailed, tailCount, onPress }: TailButtonProps) {
  const c = Colors.dark;
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    scale.value = withSequence(
      withSpring(0.85, { damping: 10 }),
      withSpring(1.1, { damping: 8 }),
      withSpring(1, { damping: 12 })
    );
    Haptics.impactAsync(
      tailed ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium
    );
    onPress();
  };

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        style={[
          styles.button,
          tailed
            ? { backgroundColor: c.accent }
            : { backgroundColor: c.accentDim, borderColor: c.accent, borderWidth: 1 },
        ]}
        onPress={handlePress}
      >
        <Ionicons
          name={tailed ? "checkmark" : "arrow-up"}
          size={14}
          color={tailed ? "#000" : c.accent}
        />
        <Text
          style={[
            styles.text,
            { color: tailed ? "#000" : c.accent },
          ]}
        >
          {tailed ? "Tailed" : "Tail"}
        </Text>
        {tailCount > 0 && (
          <View style={[styles.countBadge, { backgroundColor: tailed ? "rgba(0,0,0,0.2)" : "rgba(0,212,170,0.2)" }]}>
            <Text style={[styles.countText, { color: tailed ? "#000" : c.accent }]}>
              {tailCount}
            </Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  text: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    marginLeft: 2,
  },
  countText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
});
