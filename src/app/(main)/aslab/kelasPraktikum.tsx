
import { useEffect, useState } from "react";
import { useRouter } from "expo-router";

import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import {
  getMataPraktikumAktif,
  MataPraktikum,
} from "@/services/mataPraktikumService";

export default function KelasPraktikumScreen() {
  const router = useRouter();

  const [data, setData] = useState<MataPraktikum[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const result = await getMataPraktikumAktif();

      setData(result);
    } catch (err) {
      console.error("Gagal mengambil mata praktikum:", err);
      setError("Gagal memuat data mata praktikum.");
    } finally {
      setLoading(false);
    }
  }

  function renderItem({ item }: { item: MataPraktikum }) {
    return (
      <TouchableOpacity
        style={styles.itemCard}
        activeOpacity={0.8}
        onPress={() => {
          router.push({
            pathname: "/aslab/detailKelas",
            params: {
              id: item.id,
              nama: item.nama,
            },
            } as any)
        }}
      >
        <View style={styles.iconContainer}>
          <Ionicons
            name="book-outline"
            size={24}
            color="#BDA7FF"
          />
        </View>

        <View style={styles.itemContent}>
          <Text style={styles.itemName}>
            {item.nama}
          </Text>

          <Text style={styles.itemSubtitle}>
            Mata Praktikum
          </Text>
        </View>

        <Ionicons
          name="chevron-forward"
          size={22}
          color="#A69BBF"
        />
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons
            name="arrow-back"
            size={23}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <View>
          <Text style={styles.headerTitle}>
            Kelas Praktikum
          </Text>

          <Text style={styles.headerSubtitle}>
            Pilih mata praktikum
          </Text>
        </View>
      </View>

      {/* CONTENT */}
      <View style={styles.content}>
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator
              size="large"
              color="#A78BFA"
            />

            <Text style={styles.infoText}>
              Memuat mata praktikum...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.centerContainer}>
            <Ionicons
              name="alert-circle-outline"
              size={45}
              color="#F87171"
            />

            <Text style={styles.errorText}>
              {error}
            </Text>

            <TouchableOpacity
              style={styles.retryButton}
              onPress={loadData}
            >
              <Text style={styles.retryText}>
                Coba Lagi
              </Text>
            </TouchableOpacity>
          </View>
        ) : data.length === 0 ? (
          <View style={styles.centerContainer}>
            <Ionicons
              name="book-outline"
              size={50}
              color="#8F83AD"
            />

            <Text style={styles.emptyTitle}>
              Belum Ada Mata Praktikum
            </Text>

            <Text style={styles.infoText}>
              Tidak ditemukan mata praktikum aktif.
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>
              Mata Praktikum Aktif
            </Text>

            <FlatList
              data={data}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
            />
          </>
        )}
      </View>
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

  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 25,
  },

  sectionTitle: {
    color: "#F0EDF9",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 15,
  },

  listContent: {
    paddingBottom: 30,
  },

  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#292542",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
  },

  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#49358B",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  itemContent: {
    flex: 1,
  },

  itemName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  itemSubtitle: {
    color: "#AFA4CC",
    fontSize: 12,
    marginTop: 5,
  },

  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
  },

  infoText: {
    color: "#AFA4CC",
    fontSize: 14,
    textAlign: "center",
    marginTop: 12,
  },

  emptyTitle: {
    color: "#F0EDF9",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 15,
  },

  errorText: {
    color: "#FCA5A5",
    textAlign: "center",
    marginTop: 12,
    fontSize: 14,
  },

  retryButton: {
    backgroundColor: "#7651C9",
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 20,
  },

  retryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
