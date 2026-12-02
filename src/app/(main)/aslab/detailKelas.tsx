import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";

import { useCallback, useState } from "react";

import {
  getKelasPraktikumByMataPraktikum,
  KelasPraktikum,
} from "@/services/kelasPraktikumService";

export default function DetailKelasScreen() {
  const router = useRouter();

  const params = useLocalSearchParams();
  const id = String(params.id ?? "");
  const nama = String(params.nama ?? "");

  const namaMataPraktikum = nama || "Mata Praktikum";

  const [kelasPraktikum, setKelasPraktikum] = useState<KelasPraktikum[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Mengambil kelas praktikum dari Firestore
  const loadKelasPraktikum = useCallback(async () => {
    if (!id) {
      setError("ID mata praktikum tidak ditemukan.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await getKelasPraktikumByMataPraktikum(id);
      setKelasPraktikum(data);
    } catch (err) {
      console.error("Gagal mengambil kelas praktikum:", err);
      setError("Gagal memuat kelas praktikum.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Refresh ketika halaman dibuka atau kembali dari tambah kelas
  useFocusEffect(
    useCallback(() => {
      loadKelasPraktikum();
    }, [loadKelasPraktikum])
  );

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>
            Detail Mata Praktikum
          </Text>

          <Text style={styles.headerSubtitle}>
            Pengelolaan kelas praktikum
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* MATA PRAKTIKUM */}
        <View style={styles.courseCard}>
          <View style={styles.courseIcon}>
            <Ionicons
              name="book-outline"
              size={28}
              color="#C4B5FD"
            />
          </View>

          <Text style={styles.courseLabel}>
            Mata Praktikum
          </Text>

          <Text style={styles.courseName}>
            {namaMataPraktikum}
          </Text>
        </View>

        {/* KELAS PRAKTIKUM */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                Kelas Praktikum
              </Text>

              <Text style={styles.sectionSubtitle}>
                Kelola kelas di mata praktikum ini
              </Text>
            </View>
          </View>

          {/* TAMBAH KELAS */}
          <TouchableOpacity
            style={styles.addButton}
            activeOpacity={0.8}
            onPress={() =>
              router.push({
                pathname: "/aslab/tambahKelas",
                params: { id, nama },
              } as any)
            }
          >
            <Ionicons
              name="add-circle-outline"
              size={23}
              color="#FFFFFF"
            />

            <Text style={styles.addButtonText}>
              Tambah Kelas Praktikum
            </Text>
          </TouchableOpacity>

          {/* LOADING */}
          {loading && (
            <View style={styles.emptyCard}>
              <ActivityIndicator size="large" color="#BDA7FF" />

              <Text style={styles.emptyDescription}>
                Memuat kelas praktikum...
              </Text>
            </View>
          )}

          {/* ERROR */}
          {!loading && error !== "" && (
            <View style={styles.emptyCard}>
              <Ionicons
                name="alert-circle-outline"
                size={45}
                color="#BDA7FF"
              />

              <Text style={styles.emptyTitle}>
                Gagal Memuat Data
              </Text>

              <Text style={styles.emptyDescription}>
                {error}
              </Text>

              <TouchableOpacity
                style={styles.retryButton}
                onPress={loadKelasPraktikum}
              >
                <Text style={styles.retryButtonText}>
                  Coba Lagi
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* EMPTY STATE */}
          {!loading && error === "" && kelasPraktikum.length === 0 && (
            <View style={styles.emptyCard}>
              <Ionicons
                name="people-outline"
                size={45}
                color="#8F83AD"
              />

              <Text style={styles.emptyTitle}>
                Belum Ada Kelas Praktikum
              </Text>

              <Text style={styles.emptyDescription}>
                Kelas praktikum untuk mata praktikum ini
                belum dibuat.
              </Text>
            </View>
          )}

          {/* DAFTAR KELAS */}
          {!loading && error === "" && kelasPraktikum.length > 0 && (
            <View style={styles.classList}>
              {kelasPraktikum.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.classCard}
                activeOpacity={0.8}
                onPress={() =>
                  router.push({
                    pathname: "/aslab/detailKelasPraktikum",
                    params: {
                      id: item.id,
                      namaKelas: item.nama,
                      namaMataPraktikum: nama,
                    },
                  } as any)
                }
              >
                  <View style={styles.classIcon}>
                    <Ionicons
                      name="people-outline"
                      size={23}
                      color="#BDA7FF"
                    />
                  </View>

                  <View style={styles.classContent}>
                    <Text style={styles.className}>
                      {item.nama}
                    </Text>

                    <Text style={styles.classSubtitle}>
                      Kelas praktikum aktif
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color="#8F83AD"
                  />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function FeatureItem({
  icon,
  title,
  description,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
}) {
  return (
    <View style={styles.featureItem}>
      <View style={styles.featureIcon}>
        <Ionicons
          name={icon}
          size={22}
          color="#BDA7FF"
        />
      </View>

      <View style={styles.featureContent}>
        <Text style={styles.featureTitle}>
          {title}
        </Text>

        <Text style={styles.featureDescription}>
          {description}
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={20}
        color="#8F83AD"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1B35",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 58,
    paddingBottom: 24,
    paddingHorizontal: 22,
    backgroundColor: "#512DA8",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.12)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },

  headerText: {
    flex: 1,
  },

  headerTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
  },

  headerSubtitle: {
    color: "#D8C9F9",
    fontSize: 13,
    marginTop: 4,
  },

  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },

  courseCard: {
    backgroundColor: "#292542",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    padding: 20,
    marginBottom: 25,
  },

  courseIcon: {
    width: 55,
    height: 55,
    borderRadius: 17,
    backgroundColor: "#49358B",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  courseLabel: {
    color: "#AFA4CC",
    fontSize: 13,
  },

  courseName: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "700",
    marginTop: 6,
  },

  section: {
    marginBottom: 25,
  },

  sectionHeader: {
    marginBottom: 15,
  },

  sectionTitle: {
    color: "#F0EDF9",
    fontSize: 17,
    fontWeight: "700",
  },

  sectionSubtitle: {
    color: "#AFA4CC",
    fontSize: 13,
    marginTop: 5,
  },

  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7651C9",
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 16,
    marginBottom: 15,
  },

  addButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 10,
  },

  emptyCard: {
    backgroundColor: "#292542",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 35,
    paddingHorizontal: 20,
  },

  emptyTitle: {
    color: "#F0EDF9",
    fontSize: 15,
    fontWeight: "700",
    marginTop: 15,
  },

  emptyDescription: {
    color: "#AFA4CC",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
  },

  retryButton: {
    backgroundColor: "#7651C9",
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 12,
    marginTop: 18,
  },

  retryButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },

  classList: {
    gap: 12,
  },

  classCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#292542",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    padding: 16,
  },

  classIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "#49358B",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  classContent: {
    flex: 1,
  },

  className: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  classSubtitle: {
    color: "#AFA4CC",
    fontSize: 12,
    marginTop: 5,
  },

  featureCard: {
    backgroundColor: "#292542",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    paddingHorizontal: 15,
  },

  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 17,
  },

  featureIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#49358B",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  featureContent: {
    flex: 1,
  },

  featureTitle: {
    color: "#F0EDF9",
    fontSize: 14,
    fontWeight: "600",
  },

  featureDescription: {
    color: "#AFA4CC",
    fontSize: 12,
    marginTop: 5,
  },

  separator: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
});