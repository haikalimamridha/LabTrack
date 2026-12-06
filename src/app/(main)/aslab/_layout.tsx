import { SesiProvider } from "@/context/SesiContext";
import { Stack } from "expo-router";

export default function AslabLayout() {
  return (
    <SesiProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="jadwal" />
        <Stack.Screen name="detailJadwal" />
        <Stack.Screen name="lab" />
        <Stack.Screen name="pilihLokasi" />
      </Stack>
    </SesiProvider>
  );
}
