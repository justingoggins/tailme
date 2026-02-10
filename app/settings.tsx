import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  Alert,
  Switch,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

export default function SettingsScreen() {
  const c = Colors.dark;
  const insets = useSafeAreaInsets();
  const { user, refreshUser, logout } = useAuth();

  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [isPrivate, setIsPrivate] = useState(user?.isPrivate || false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiRequest("PUT", "/api/profile", {
        displayName: displayName.trim(),
        bio: bio.trim(),
        isPrivate,
      });
      await refreshUser();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Saved", "Your profile has been updated.");
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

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
        <Text style={[styles.headerTitle, { color: c.text }]}>Settings</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>PROFILE</Text>

        <View style={[styles.fieldGroup, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.field, { borderBottomColor: c.border }]}>
            <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>Display Name</Text>
            <TextInput
              style={[styles.fieldInput, { color: c.text }]}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your name"
              placeholderTextColor={c.textTertiary}
            />
          </View>
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>Bio</Text>
            <TextInput
              style={[styles.fieldInput, { color: c.text }]}
              value={bio}
              onChangeText={setBio}
              placeholder="Write a short bio"
              placeholderTextColor={c.textTertiary}
              multiline
            />
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>PRIVACY</Text>

        <View style={[styles.fieldGroup, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.switchRow}>
            <View style={styles.switchInfo}>
              <Text style={[styles.switchLabel, { color: c.text }]}>Private Account</Text>
              <Text style={[styles.switchDesc, { color: c.textSecondary }]}>
                Only approved followers can see your picks
              </Text>
            </View>
            <Switch
              value={isPrivate}
              onValueChange={(v) => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setIsPrivate(v);
              }}
              trackColor={{ false: c.border, true: c.accent }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.saveBtn,
            { backgroundColor: c.accent, opacity: pressed || saving ? 0.8 : 1 },
          ]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveBtnText}>{saving ? "Saving..." : "Save Changes"}</Text>
        </Pressable>

        <Text style={[styles.sectionTitle, { color: c.textSecondary, marginTop: 30 }]}>ABOUT</Text>

        <View style={[styles.fieldGroup, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.infoRow}>
            <Text style={[styles.infoText, { color: c.textSecondary }]}>
              TailMe provides information and tracking only. TailMe does not accept wagers, place bets, or handle funds.
            </Text>
          </View>
        </View>

        <Pressable
          style={[styles.logoutBtn, { borderColor: c.danger }]}
          onPress={handleLogout}
        >
          <Feather name="log-out" size={16} color={c.danger} />
          <Text style={[styles.logoutBtnText, { color: c.danger }]}>Logout</Text>
        </Pressable>
      </ScrollView>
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
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 6,
  },
  fieldGroup: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 20,
  },
  field: {
    padding: 14,
    borderBottomWidth: 0.5,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginBottom: 4,
  },
  fieldInput: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  switchInfo: {
    flex: 1,
  },
  switchLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  switchDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  saveBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    color: "#000",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  infoRow: {
    padding: 14,
  },
  infoText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 20,
  },
  logoutBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
