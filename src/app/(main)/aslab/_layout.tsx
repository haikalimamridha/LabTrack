import { Stack } from "expo-router";

export default function AslabLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        animationDuration: 280,
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
      }}
    >
      <Stack.Screen name="lab" />
      <Stack.Screen name="kelasPraktikum" />
      <Stack.Screen name="detailKelas" />
      <Stack.Screen name="pilihLokasi" />
    </Stack>
  );
}