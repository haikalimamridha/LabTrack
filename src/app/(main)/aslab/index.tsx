
import { useAuth } from "@/context/AuthContext";

import AppCard from "@/components/ui/appCard";
import AppSectionTitle from "@/components/ui/appSectionTitle";

import {
  Ionicons,
  MaterialCommunityIcons,
} from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function AslabDashboard() {
  const router = useRouter();
  const { profile } = useAuth();

  const namaAslab = profile?.nama ?? "Aslab";

  const menuItems = [
    {
      label: "Laboratorium",
      icon: "domain" as const,
      onPress: () => router.push("/aslab/lab" as any),
    },
    {
      label: "Kelas Praktikum",
      icon: "book-clock" as const,
      onPress: () => router.push("/aslab/kelasPraktikum" as any),
    },
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
      >
        {/* HEADER */}
        <LinearGradient
          colors={["#7928CA", "#512DA8", "#29215C"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerBanner}
        >
          <View style={styles.headerDecoration} />

          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.avatarCircle}
              onPress={() => router.push("/profile")}
              activeOpacity={0.85}
            >
              <Ionicons
                name="person"
                size={25}
                color="#FFFFFF"
              />
            </TouchableOpacity>

            <View style={styles.headerTextCol}>
              <Text style={styles.helloText}>
                Halo, Aslab!
              </Text>

              <Text
                style={styles.userName}
                numberOfLines={1}
              >
                {namaAslab}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* BODY */}
        <View style={styles.body}>
          <AppCard
            gradientColors={[
              "#39325E",
              "#292542",
              "#25213C",
            ]}
            style={styles.menuCard}
          >
            <AppSectionTitle title="Menu Utama" />

            <View style={styles.menuGrid}>
              {menuItems.map((item) => (
                <TouchableOpacity
                  key={item.label}
                  style={styles.menuBox}
                  onPress={item.onPress}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={["#7651C9", "#49358B"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.menuIconCircle}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={23}
                      color="#FFFFFF"
                    />
                  </LinearGradient>

                  <Text style={styles.menuLabel}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </AppCard>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1B35",
  },

  scrollContent: {
    paddingTop: 0,
    paddingBottom: 36,
  },

  headerBanner: {
    paddingTop: 58,
    paddingBottom: 78,
    paddingHorizontal: 22,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: "visible",
  },

  headerDecoration: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "rgba(255,255,255,0.06)",
    right: -55,
    top: -55,
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatarCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.45)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  headerTextCol: {
    flex: 1,
  },

  helloText: {
    color: "#E4D8FF",
    fontSize: 13,
    fontWeight: "500",
    marginBottom: 3,
  },

  userName: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: 0.2,
  },

  body: {
    paddingHorizontal: 20,
    marginTop: -42,
  },

  menuCard: {
    marginBottom: 18,
    borderRadius: 22,
    padding: 20,
  },

  menuGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    columnGap: 12,
    rowGap: 13,
  },

  menuBox: {
    width: "46%",
    aspectRatio: 1,
    backgroundColor: "rgba(255,255,255,0.055)",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
  },

  menuIconCircle: {
    width: 43,
    height: 43,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },

  menuLabel: {
    color: "#F0EDF9",
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
});
