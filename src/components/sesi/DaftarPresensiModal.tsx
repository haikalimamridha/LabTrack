import { useRekapSesi } from "@/context/SesiContext";
import { formatJam } from "@/data/sesi";
import {
    formatTanggal,
    hitungTerlambat,
    type Sesi,
} from "@/services/sessionService";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import {
    ActivityIndicator,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

type Props = {
  /** Sesi yang dipantau. null = modal tertutup. */
  sesi: Sesi | null;
  onClose: () => void;
};

type Tab = "hadir" | "belum";

/**
 * Daftar presensi real-time untuk satu sesi (dipakai di halaman Sesi asprak).
 *
 * Konten dipisah ke komponen `IsiModal` supaya listener Firestore
 * (useRekapSesi) hanya aktif selama modal terbuka, bukan untuk semua kartu.
 */
export default function DaftarPresensiModal({ sesi, onClose }: Props) {
  return (
    <Modal
      visible={sesi !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.box}>
          {sesi && <IsiModal sesi={sesi} onClose={onClose} />}
        </View>
      </View>
    </Modal>
  );
}

function IsiModal({ sesi, onClose }: { sesi: Sesi; onClose: () => void }) {
  const { kehadiran, peserta, belumHadir, loading, error } = useRekapSesi(sesi);
  const [tab, setTab] = useState<Tab>("hadir");

  // Urut berdasarkan waktu presensi (yang paling awal di atas).
  const daftarHadir = [...kehadiran].sort(
    (a, b) =>
      (a.waktu?.getTime() ?? Infinity) - (b.waktu?.getTime() ?? Infinity),
  );

  const jumlahHadir = kehadiran.filter((k) => k.status === "hadir").length;
  const jumlahIzin = kehadiran.filter((k) => k.status === "izin").length;

  // Izin tidak pernah dihitung terlambat (bebas denda).
  const apakahTerlambat = (k: (typeof kehadiran)[number]) =>
    k.status === "hadir" && !!k.waktu && hitungTerlambat(k.waktu, sesi);
  const jumlahTerlambat = kehadiran.filter(apakahTerlambat).length;

  return (
    <>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Daftar Presensi</Text>
          <Text style={styles.subject} numberOfLines={1}>
            {sesi.mataPraktikum} • Kelas {sesi.kelas}
          </Text>
          <Text style={styles.meta}>
            {formatTanggal(sesi.tanggal)} • {sesi.waktuMulai} -{" "}
            {sesi.waktuSelesai}
          </Text>
        </View>

        <TouchableOpacity onPress={onClose} hitSlop={10}>
          <MaterialCommunityIcons name="close" size={22} color="#B8BCC4" />
        </TouchableOpacity>
      </View>

      {/* Ringkasan */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {jumlahHadir}
            {peserta.length > 0 ? `/${peserta.length}` : ""}
          </Text>
          <Text style={styles.summaryLabel}>Hadir</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{jumlahTerlambat}</Text>
          <Text style={styles.summaryLabel}>Telat</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{jumlahIzin}</Text>
          <Text style={styles.summaryLabel}>Izin</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {peserta.length > 0 ? belumHadir.length : "-"}
          </Text>
          <Text style={styles.summaryLabel}>Belum</Text>
        </View>
      </View>

      {/* Tab */}
      <View style={styles.tabRow}>
        {(
          [
            ["hadir", `Sudah Presensi (${kehadiran.length})`],
            ["belum", `Belum (${belumHadir.length})`],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <TouchableOpacity
            key={key}
            style={[styles.tab, tab === key && styles.tabActive]}
            activeOpacity={0.8}
            onPress={() => setTab(key)}
          >
            <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Daftar */}
      <ScrollView style={styles.list} contentContainerStyle={{ gap: 8 }}>
        {loading ? (
          <ActivityIndicator color="#B99AFF" style={{ marginVertical: 24 }} />
        ) : error ? (
          <Text style={styles.empty}>{error}</Text>
        ) : tab === "hadir" ? (
          daftarHadir.length > 0 ? (
            daftarHadir.map((k) => (
              <View key={k.id} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {k.nama || "(tanpa nama)"}
                  </Text>
                  <Text style={styles.nim}>{k.nim}</Text>
                </View>

                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <View
                    style={[
                      styles.badge,
                      k.status === "izin"
                        ? styles.badgeIzin
                        : apakahTerlambat(k)
                          ? styles.badgeTelat
                          : styles.badgeHadir,
                    ]}
                  >
                    <Text style={styles.badgeText}>
                      {k.status === "izin"
                        ? "Izin"
                        : apakahTerlambat(k)
                          ? "Terlambat"
                          : "Tepat waktu"}
                    </Text>
                  </View>
                  {k.waktu && (
                    <Text style={styles.time}>
                      {formatJam(k.waktu.toISOString())}
                    </Text>
                  )}
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.empty}>Belum ada praktikan yang presensi.</Text>
          )
        ) : belumHadir.length > 0 ? (
          belumHadir.map((p) => (
            <View key={p.uid} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {p.nama || "(tanpa nama)"}
                </Text>
                <Text style={styles.nim}>{p.nim}</Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>
            {peserta.length === 0
              ? "Daftar peserta kelas tidak dapat dimuat."
              : "Semua praktikan sudah presensi."}
          </Text>
        )}
      </ScrollView>

      <TouchableOpacity
        style={styles.closeButton}
        activeOpacity={0.8}
        onPress={onClose}
      >
        <Text style={styles.closeButtonText}>Tutup</Text>
      </TouchableOpacity>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  box: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "85%",
    backgroundColor: "#282442",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#49415F",
  },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  title: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  subject: { color: "#E2D9F5", fontSize: 13, fontWeight: "600", marginTop: 4 },
  meta: { color: "#A6A2BA", fontSize: 11, marginTop: 2 },

  summaryRow: { flexDirection: "row", gap: 8, marginTop: 16 },
  summaryItem: {
    flex: 1,
    backgroundColor: "#342E50",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  summaryValue: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  summaryLabel: { color: "#A6A2BA", fontSize: 11, marginTop: 2 },

  tabRow: { flexDirection: "row", gap: 8, marginTop: 14, marginBottom: 10 },
  tab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "#342E50",
  },
  tabActive: { backgroundColor: "#625ff0" },
  tabText: { color: "#A6A2BA", fontSize: 12, fontWeight: "700" },
  tabTextActive: { color: "#FFFFFF" },

  list: { flexGrow: 0 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#342E50",
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  name: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  nim: { color: "#A6A2BA", fontSize: 11, marginTop: 2 },
  time: { color: "#A6A2BA", fontSize: 11 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  badgeHadir: { backgroundColor: "#1F6F4A" },
  badgeIzin: { backgroundColor: "#8A6A1F" },
  badgeTelat: { backgroundColor: "#A33B3B" },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  empty: {
    color: "#A6A2BA",
    fontSize: 12,
    textAlign: "center",
    marginVertical: 24,
  },

  closeButton: {
    backgroundColor: "#625ff0",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 16,
  },
  closeButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "bold" },
});
