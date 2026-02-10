import { Stack } from "expo-router";
import Colors from "@/constants/colors";

export default function AuthLayout() {
  const c = Colors.dark;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
