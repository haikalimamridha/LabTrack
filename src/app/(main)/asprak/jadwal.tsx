
import { useJadwal } from "@/hooks/useJadwal";
import { useAuth } from "@/context/AuthContext";
import { useSesi } from "@/context/SesiContext";
import {
  formatTanggal,
  tanggalHari,
  type Jadwal,
} from "@/services/sessionService";

import AppCard from "@/components/ui/appCard";
import AppSectionTitle from "@/components/ui/appSectionTitle";

import {
  Feather,
  Ionicons,
  MaterialCommunityIcons,
} from "@expo/vector-icons";

import { listenLaboratorium, type Laboratorium } from "@/services/laboratoriumService";

import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type FilterMode = "Semua" | "Hari Ini" | "Kelas";

export default function AsprakJadwalScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { daftarSesi, tambahSesi } = useSesi();

  const {
    jadwal: jadwalTampil,
    loading,
    error,
    tanpaKelas,
  } = useJadwal();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] =
    useState<FilterMode>("Semua");

  const [sortByHari, setSortByHari] = useState(false);
  const [daftarLab, setDaftarLab] = useState<Laboratorium[]>([]);

  // Modal pembuatan sesi dari jadwal yang ditugaskan kepada Asprak.
  const [jadwalSesi, setJadwalSesi] = useState<Jadwal | null>(null);
  const [tanggalDipilih, setTanggalDipilih] = useState<string | null>(null);
  const [modePraktikum, setModePraktikum] = useState<"offline" | "online">("offline");
  const [membuat, setMembuat] = useState(false);
  
  useEffect(() => {
    const unsubscribe = listenLaboratorium(
      (data) => {
        setDaftarLab(data);
      },
      (error) => {
        console.error("Gagal memuat laboratorium:", error);
      }
    );

    return unsubscribe;
  }, []);

  const hariNamaHariIni = useMemo(() => {
    const namaHari = [
      "Minggu",
      "Senin",
      "Selasa",
      "Rabu",
      "Kamis",
      "Jumat",
      "Sabtu",
    ];

    return namaHari[new Date().getDay()];
  }, []);

  const filteredJadwal = useMemo(() => {
    let list = [...jadwalTampil];

    if (selectedFilter === "Hari Ini") {
      list = list.filter(
        (item) =>
          item.hari?.toLowerCase().trim() ===
          hariNamaHariIni.toLowerCase()
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();

      list = list.filter(
        (item) =>
          item.mataPraktikum?.toLowerCase().includes(q) ||
          item.asisten?.toLowerCase().includes(q) ||
          item.kelas?.toLowerCase().includes(q)
      );
    }

    if (sortByHari) {
      const urutanHari: Record<string, number> = {
        senin: 1,
        selasa: 2,
        rabu: 3,
        kamis: 4,
        jumat: 5,
        "jum'at": 5,
        sabtu: 6,
        minggu: 7,
      };

      list.sort(
        (a, b) =>
          (urutanHari[a.hari?.toLowerCase().trim() ?? ""] ?? 99) -
          (urutanHari[b.hari?.toLowerCase().trim() ?? ""] ?? 99)
      );
    }

    return list;
  }, [
    jadwalTampil,
    searchQuery,
    selectedFilter,
    sortByHari,
    hariNamaHariIni,
  ]);

  const filterChips: {
    label: string;
    value: FilterMode;
  }[] = [
    { label: "Semua", value: "Semua" },
    {
      label: `Hari Ini (${hariNamaHariIni})`,
      value: "Hari Ini",
    },
    { label: "Jadwal Ditugaskan", value: "Kelas" },
  ];

  // Satu jadwal boleh memiliki banyak sesi, tetapi satu tanggal hanya sekali.
  const sudahAda = (jadwalId: string, tanggal: string) =>
    daftarSesi.some((s) => s.scheduleId === jadwalId && s.tanggal === tanggal);

  const buatSesiDari = async (item: Jadwal, tanggal: string) => {
    if (membuat) return;
    if (!profile?.uid) {
      Alert.alert("Gagal", "Akun Asprak tidak terdeteksi. Silakan login kembali.");
      return;
    }
    const lab = daftarLab.find((l) => l.id === item.labId);
    if (!item.labId || !lab) {
      Alert.alert("Laboratorium Tidak Tersedia", "Laboratorium pada jadwal ini tidak ditemukan atau sudah tidak aktif. Hubungi Aslab untuk memperbarui jadwal.");
      return;
    }

    setMembuat(true);
    try {
      const hasil = await tambahSesi({
        kelasId: item.kelasId ?? "",
        mataPraktikumId: item.mataPraktikumId,
        mataPraktikum: item.mataPraktikum,
        kode: item.kode ?? "",
        kelas: item.kelas,
        scheduleId: item.id,
        labId: item.labId,
        tanggal,
        hari: item.hari,
        waktuMulai: item.waktuMulai,
        waktuSelesai: item.waktuSelesai,
        modePraktikum,
        radiusPresensi: 100,
        asprakIds: [profile.uid],
        gracePeriodMinutes: item.gracePeriodMinutes ?? 10,
      });

      if (hasil.ok) {
        setJadwalSesi(null);
        setTanggalDipilih(null);
        setModePraktikum("offline");
        Alert.alert("Berhasil", `Sesi ${formatTanggal(tanggal)} berhasil dibuat. Buka sesinya dari tab Sesi.`);
      } else {
        Alert.alert("Gagal", hasil.pesan);
      }
    } catch (e: any) {
      console.error("Gagal membuat sesi:", e);
      Alert.alert("Gagal", e?.message ?? "Terjadi kesalahan saat membuat sesi.");
    } finally {
      setMembuat(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces
        alwaysBounceVertical
        overScrollMode="always"
        decelerationRate="normal"
      >
        {/* BACK BUTTON */}
        <Pressable
          style={styles.backButton}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/asprak");
            }
          }}
        >
          <Ionicons
            name="arrow-back"
            size={23}
            color="#FFFFFF"
          />
        </Pressable>

        {/* HEADER */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>
              Jadwal
            </Text>

            {!loading && !error && (
              <Text style={styles.headerSubtitle}>
                {jadwalTampil.length} jadwal praktikum tersedia
              </Text>
            )}
          </View>

          <View style={styles.countPill}>
            <Text style={styles.countPillText}>
              {jadwalTampil.length}
            </Text>
          </View>
        </View>

        {/* SEARCH */}
        <View style={styles.searchBox}>
          <Feather
            name="search"
            size={18}
            color="#9C98B2"
          />

          <TextInput
            style={styles.searchInput}
            placeholder="Cari mata praktikum, asisten, ruang..."
            placeholderTextColor="#8E8AA3"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />

          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery("")}
              hitSlop={{
                top: 8,
                bottom: 8,
                left: 8,
                right: 8,
              }}
            >
              <Feather
                name="x"
                size={16}
                color="#9C98B2"
              />
            </TouchableOpacity>
          )}
        </View>

        {/* FILTER SECTION */}
        <AppSectionTitle title="Jadwal Praktikum" />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          style={styles.chipsScroll}
        >
          {filterChips.map((chip) => {
            const active =
              selectedFilter === chip.value;

            return (
              <TouchableOpacity
                key={chip.value}
                style={[
                  styles.chip,
                  active && styles.chipActive,
                ]}
                onPress={() =>
                  setSelectedFilter(chip.value)
                }
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && styles.chipTextActive,
                  ]}
                >
                  {chip.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* CONTENT STATES */}
        {loading ? (
          <AppCard style={styles.stateCard}>
            <ActivityIndicator
              color="#B58AFF"
              size="large"
            />

            <Text style={styles.stateText}>
              Memuat jadwal praktikum...
            </Text>
          </AppCard>
        ) : error ? (
          <AppCard style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={28}
                color="#FF6B7E"
              />
            </View>

            <Text style={styles.emptyTitle}>
              Gagal memuat jadwal
            </Text>

            <Text style={styles.stateText}>
              {error}
            </Text>
          </AppCard>
        ) : filteredJadwal.length === 0 ? (
          <AppCard style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <MaterialCommunityIcons
                name="calendar-blank-outline"
                size={28}
                color="#B56DF0"
              />
            </View>

            <Text style={styles.emptyTitle}>
              Tidak ada jadwal
            </Text>

            <Text style={styles.stateText}>
              {tanpaKelas
                ? "Belum ada jadwal yang ditugaskan ke akunmu."
                : searchQuery.trim() ||
                    selectedFilter !== "Semua"
                ? "Tidak ada jadwal yang cocok dengan filter atau pencarian."
                : "Belum ada jadwal yang ditugaskan kepadamu."}
            </Text>
          </AppCard>
        ) : (
          /* SCHEDULE LIST */
          <View style={styles.listContainer}>
            {filteredJadwal.map((item, index) => (
              <AppCard
                key={item.id}
                style={styles.scheduleCard}
              >
                {/* LEFT TILE */}
                <View style={styles.cardThumb}>
                  <Text style={styles.thumbLabel}>
                    KELAS
                  </Text>

                  <Text
                    style={styles.thumbCode}
                    numberOfLines={1}
                  >
                    {item.kelas || "-"}
                  </Text>

                  <Text style={styles.thumbIndex}>
                    #{String(index + 1).padStart(2, "0")}
                  </Text>
                </View>

                {/* RIGHT INFO */}
                <View style={styles.cardBody}>
                  <Text
                    style={styles.subject}
                    numberOfLines={2}
                  >
                    {item.mataPraktikum}
                  </Text>

                  <View style={styles.assistantRow}>
                    <Feather
                      name="user"
                      size={12}
                      color="#9C98B2"
                    />

                    <Text
                      style={styles.assistantText}
                      numberOfLines={1}
                    >
                      {item.asisten}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Text style={styles.metaPrimary}>
                      {item.hari} · {item.waktuMulai} - {item.waktuSelesai}
                    </Text>

                    <Text
                      style={styles.metaSecondary}
                      numberOfLines={1}
                    >
                      {daftarLab.find((lab) => lab.id === item.labId)?.nama}
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      setTanggalDipilih(null);
                      setModePraktikum("offline");
                      setJadwalSesi(item);
                    }}
                    style={styles.createSessionButton}
                  >
                    <LinearGradient
                      colors={["#7651C9", "#49358B"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.createSessionGradient}
                    >
                      <MaterialCommunityIcons name="calendar-plus" size={18} color="#FFFFFF" />
                      <Text style={styles.createSessionText}>Buat Sesi dari Jadwal Ini</Text>
                      <MaterialCommunityIcons name="arrow-right" size={17} color="#FFFFFF" />
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </AppCard>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={jadwalSesi !== null}
        transparent
        animationType="slide"
        onRequestClose={() => { if (!membuat) setJadwalSesi(null); }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={styles.sessionModalIcon}>
                <MaterialCommunityIcons name="calendar-plus" size={25} color="#B99AFF" />
              </View>
              <TouchableOpacity style={styles.closeButton} onPress={() => setJadwalSesi(null)} disabled={membuat}>
                <MaterialCommunityIcons name="close" size={21} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalTitle}>Buat Sesi Praktikum</Text>
            <Text style={styles.modalSubtitle}>Pilih tanggal pertemuan untuk membuat sesi praktikum.</Text>

            <View style={styles.sessionInfo}>
              <Text style={styles.sessionSubject}>{jadwalSesi?.mataPraktikum}</Text>
              <View style={styles.sessionClassRow}>
                <MaterialCommunityIcons name="account-group-outline" size={16} color="#A9A2C7" />
                <Text style={styles.sessionClass}>Kelas {jadwalSesi?.kelas}</Text>
              </View>
              <View style={styles.sessionLabInfo}>
                <MaterialCommunityIcons name="domain" size={17} color="#69D9A3" />
                <Text style={styles.sessionLabName}>
                  {daftarLab.find((lab) => lab.id === jadwalSesi?.labId)?.nama ?? "Laboratorium tidak tersedia"}
                </Text>
              </View>
              <View style={styles.sessionDetails}>
                <View style={styles.sessionDetailItem}>
                  <MaterialCommunityIcons name="calendar-outline" size={16} color="#B99AFF" />
                  <Text style={styles.sessionDetailText}>{jadwalSesi?.hari}</Text>
                </View>
                <View style={styles.sessionDetailItem}>
                  <MaterialCommunityIcons name="clock-outline" size={16} color="#B99AFF" />
                  <Text style={styles.sessionDetailText}>{jadwalSesi?.waktuMulai} - {jadwalSesi?.waktuSelesai}</Text>
                </View>
              </View>
              <Text style={styles.graceText}>Grace period: {jadwalSesi?.gracePeriodMinutes ?? 10} menit</Text>
            </View>

            <Text style={styles.fieldLabel}>Pilih Tanggal Pertemuan</Text>
            <View style={styles.dateList}>
              <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled>
                {jadwalSesi && tanggalHari(jadwalSesi.hari).map((tanggal) => {
                  const ada = sudahAda(jadwalSesi.id, tanggal);
                  const terpilih = tanggalDipilih === tanggal;
                  return (
                    <TouchableOpacity
                      key={tanggal}
                      style={[styles.dateItem, ada && styles.dateItemDisabled, terpilih && styles.dateItemSelected]}
                      disabled={ada || membuat}
                      activeOpacity={0.8}
                      onPress={() => setTanggalDipilih(tanggal)}
                    >
                      <View style={styles.dateIcon}>
                        <MaterialCommunityIcons
                          name={ada || terpilih ? "check-circle" : "calendar"}
                          size={20}
                          color={ada ? "#69D9A3" : terpilih ? "#D8B4FE" : "#B99AFF"}
                        />
                      </View>
                      <View style={styles.dateInfo}>
                        <Text style={styles.dateText}>{formatTanggal(tanggal)}</Text>
                        <Text style={styles.dateStatus}>{ada ? "Sesi sudah dibuat" : "Belum ada sesi"}</Text>
                      </View>
                      <MaterialCommunityIcons name={ada ? "check" : "chevron-right"} size={20} color={ada ? "#69D9A3" : "#A9A2C7"} />
                    </TouchableOpacity>
                  );
                })}
                <View style={styles.modeContainer}>
                  <Text style={styles.fieldLabel}>Mode Praktikum</Text>
                  <View style={styles.modeRow}>
                    {(["offline", "online"] as const).map((mode) => (
                      <TouchableOpacity key={mode} onPress={() => setModePraktikum(mode)} style={[styles.modeButton, modePraktikum === mode && styles.modeButtonActive]}>
                        <Text style={[styles.modeButtonText, modePraktikum === mode && styles.modeButtonTextActive]}>{mode === "offline" ? "Offline" : "Online"}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </ScrollView>
            </View>

            <Text style={styles.helperText}>Tanggal yang sudah memiliki sesi tidak dapat dipilih. Satu jadwal dapat memiliki beberapa sesi pada tanggal yang berbeda.</Text>
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalPrimaryButton, (!tanggalDipilih || membuat) && styles.modalButtonDisabled]}
                disabled={!tanggalDipilih || membuat}
                onPress={() => { if (jadwalSesi && tanggalDipilih) buatSesiDari(jadwalSesi, tanggalDipilih); }}
              >
                {membuat ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.modalButtonText}>Buat Sesi</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSecondaryButton} disabled={membuat} onPress={() => { setJadwalSesi(null); setTanggalDipilih(null); setModePraktikum("offline"); }}>
                <Text style={styles.modalButtonText}>Tutup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1B35",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 115,
  },

  // Header
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  headerTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: 0.2,
  },

  headerSubtitle: {
    color: "#9C98B2",
    fontSize: 12,
    marginTop: 2,
  },

  countPill: {
    backgroundColor: "#2F2B4A",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },

  countPillText: {
    color: "#D5C2FF",
    fontSize: 13,
    fontWeight: "700",
  },

  // Search
  searchBox: {
    height: 48,
    backgroundColor: "#2F2C44",
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 22,
  },

  searchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13,
  },

  // Filter
  chipsScroll: {
    marginHorizontal: -20,
    marginBottom: 18,
  },

  chipsRow: {
    paddingHorizontal: 20,
    gap: 10,
  },

  chip: {
    backgroundColor: "#4A4665",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },

  chipActive: {
    backgroundColor: "#625FF0",
  },

  chipText: {
    color: "#E2DFEE",
    fontSize: 12,
    fontWeight: "600",
  },

  chipTextActive: {
    color: "#FFFFFF",
  },

  // Schedule list
  listContainer: {
    gap: 12,
  },

  scheduleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 12,
    borderRadius: 16,
  },

  cardThumb: {
    width: 72,
    height: 76,
    borderRadius: 12,
    backgroundColor: "#3D3859",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },

  thumbLabel: {
    color: "#A6A2BA",
    fontSize: 9,
    fontWeight: "600",
    marginBottom: 5,
    letterSpacing: 0.5,
  },

  thumbCode: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 4,
  },

  thumbIndex: {
    color: "#A6A2BA",
    fontSize: 10,
    fontWeight: "600",
  },

  cardBody: {
    flex: 1,
  },

  subject: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },

  assistantRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 6,
  },

  assistantText: {
    flex: 1,
    color: "#A6A2BA",
    fontSize: 12,
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },

  metaPrimary: {
    color: "#E5E3EC",
    fontSize: 12,
    fontWeight: "600",
  },

  metaSecondary: {
    flex: 1,
    color: "#A6A2BA",
    fontSize: 11,
    fontWeight: "500",
    textAlign: "right",
  },

  // Loading / Error / Empty
  stateCard: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 180,
    padding: 28,
  },

  stateIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#3A3654",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 6,
    textAlign: "center",
  },

  stateText: {
    color: "#9C98B2",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
    marginTop: 8,
  },

  // Tombol buat sesi dan modal (mengikuti desain modal Aslab)
  createSessionButton: { borderRadius: 12, overflow: "hidden", marginTop: 12 },
  createSessionGradient: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingVertical: 13, paddingHorizontal: 12 },
  createSessionText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700", flex: 1, textAlign: "center" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.72)", justifyContent: "center", padding: 18 },
  modalBox: { backgroundColor: "#302A4D", borderRadius: 22, padding: 20, maxHeight: "90%", borderWidth: 1, borderColor: "#51466F" },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sessionModalIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: "#45366B", alignItems: "center", justifyContent: "center" },
  closeButton: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#49415F", alignItems: "center", justifyContent: "center" },
  modalTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "800" },
  modalSubtitle: { color: "#B8B0D0", fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 14 },
  sessionInfo: { backgroundColor: "#24203B", borderRadius: 14, padding: 14, gap: 9, marginBottom: 16 },
  sessionSubject: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  sessionClassRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  sessionClass: { color: "#D8C9F7", fontSize: 12, fontWeight: "600" },
  sessionLabInfo: { flexDirection: "row", alignItems: "center", gap: 7 },
  sessionLabName: { color: "#CFC7E1", fontSize: 12, flex: 1 },
  sessionDetails: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  sessionDetailItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  sessionDetailText: { color: "#E6DFF3", fontSize: 11 },
  graceText: { color: "#AFA5C8", fontSize: 11 },
  fieldLabel: { color: "#DDD6EF", fontSize: 12, fontWeight: "700", marginBottom: 8 },
  dateList: { maxHeight: 235 },
  dateItem: { flexDirection: "row", alignItems: "center", backgroundColor: "#403957", borderRadius: 11, padding: 11, marginBottom: 8, gap: 10 },
  dateItemDisabled: { opacity: 0.58 },
  dateItemSelected: { borderWidth: 1, borderColor: "#B99AFF", backgroundColor: "#493B68" },
  dateIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#51456F", alignItems: "center", justifyContent: "center" },
  dateInfo: { flex: 1 },
  dateText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  dateStatus: { color: "#B8B0D0", fontSize: 10, marginTop: 3 },
  modeContainer: { marginTop: 12 },
  modeRow: { flexDirection: "row", gap: 10 },
  modeButton: { flex: 1, padding: 12, borderRadius: 11, borderWidth: 1, borderColor: "#51466F", alignItems: "center" },
  modeButtonActive: { borderColor: "#B99AFF", backgroundColor: "#493B68" },
  modeButtonText: { color: "#FFFFFF", fontWeight: "600", fontSize: 12 },
  modeButtonTextActive: { color: "#D8B4FE" },
  helperText: { color: "#AFA5C8", fontSize: 10, lineHeight: 15, marginTop: 10 },
  modalFooter: { gap: 9, marginTop: 14 },
  modalPrimaryButton: { backgroundColor: "#7651C9", borderRadius: 11, paddingVertical: 13, alignItems: "center", justifyContent: "center" },
  modalSecondaryButton: { backgroundColor: "#49415F", borderRadius: 11, paddingVertical: 12, alignItems: "center" },
  modalButtonDisabled: { backgroundColor: "#403957", opacity: 0.55 },
  modalButtonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },

  // Back button
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.13)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
});
