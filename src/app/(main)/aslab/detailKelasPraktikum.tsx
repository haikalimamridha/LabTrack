import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useEffect, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import TimePicker from "@/components/ui/timePicker";
import { listenSemuaLaboratorium } from "@/services/laboratoriumService";
import {
  simpanJadwalKelasPraktikum,
  getKelasPraktikumById,
  getSemuaAsprak,
  getSemuaPraktikan,
  simpanDistribusiAsprak,
  simpanDistribusiPraktikan,
  type Asprak,
  type Praktikan,
} from "@/services/kelasPraktikumService";

const HARI = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

export default function DetailKelasPraktikumScreen() {
  const router = useRouter();

  const { id, namaKelas, namaMataPraktikum } =
    useLocalSearchParams();

  const [showJadwalModal, setShowJadwalModal] =
    useState(false);

  // FORM JADWAL
  const [hari, setHari] = useState("");
  const [jamMulai, setJamMulai] = useState("08:00");
  const [jamSelesai, setJamSelesai] = useState("10:00");

  const [laboratoriumId, setLaboratoriumId] = useState("");
  const [laboratoriumNama, setLaboratoriumNama] = useState("");

  const [laboratoriumList, setLaboratoriumList] = useState<any[]>([]);
  const [showHariModal, setShowHariModal] = useState(false);
  const [loadingJadwal, setLoadingJadwal] = useState(false);

  // DISTRIBUSI ASPRAK
  const [showAsprakModal, setShowAsprakModal] = useState(false);
  const [daftarAsprak, setDaftarAsprak] = useState<Asprak[]>([]);
  const [asprakTerpilih, setAsprakTerpilih] = useState<Asprak[]>([]);
  const [loadingAsprak, setLoadingAsprak] = useState(false);
  const [loadingSimpanAsprak, setLoadingSimpanAsprak] = useState(false);

  // DISTRIBUSI PRAKTIKAN
  const [showPraktikanModal, setShowPraktikanModal] = useState(false);
  const [daftarPraktikan, setDaftarPraktikan] = useState<Praktikan[]>([]);
  const [praktikanTerpilih, setPraktikanTerpilih] = useState<Praktikan[]>([]);
  const [loadingPraktikan, setLoadingPraktikan] = useState(false);
  const [loadingSimpanPraktikan, setLoadingSimpanPraktikan] = useState(false);

  // LISTEN LABORATORIUM
  useEffect(() => {
    const unsubscribe = listenSemuaLaboratorium((data) => {
      setLaboratoriumList(data);
    });

    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, []);

  // SIMPAN JADWAL
  const handleSimpanJadwal = async () => {
    if (!id) {
      Alert.alert("Error", "ID kelas praktikum tidak ditemukan.");
      return;
    }

    if (!hari) {
      Alert.alert("Perhatian", "Silakan pilih hari praktikum.");
      return;
    }

    if (!laboratoriumId) {
      Alert.alert("Perhatian", "Silakan pilih laboratorium.");
      return;
    }

    if (!jamMulai || !jamSelesai) {
      Alert.alert("Perhatian", "Silakan lengkapi waktu praktikum.");
      return;
    }

    if (jamMulai >= jamSelesai) {
      Alert.alert(
        "Perhatian",
        "Jam selesai harus lebih besar dari jam mulai."
      );
      return;
    }

    try {
      setLoadingJadwal(true);

      await simpanJadwalKelasPraktikum(String(id), {
        hari,
        jamMulai,
        jamSelesai,
        laboratoriumId,
        laboratoriumNama,
      });

      Alert.alert(
        "Berhasil",
        "Jadwal kelas praktikum berhasil disimpan."
      );

      setShowJadwalModal(false);
    } catch (error) {
      console.error("Gagal menyimpan jadwal:", error);

      Alert.alert(
        "Gagal",
        "Jadwal tidak berhasil disimpan. Silakan coba lagi."
      );
    } finally {
      setLoadingJadwal(false);
    }
  };

  // BUKA MODAL DISTRIBUSI ASPRAK
  const handleBukaAsprak = async () => {
    if (!id) return;
    setShowAsprakModal(true);
    setLoadingAsprak(true);
    try {
      const [users, kelas] = await Promise.all([
        getSemuaAsprak(),
        getKelasPraktikumById(String(id)),
      ]);
      setDaftarAsprak(users);
      setAsprakTerpilih(kelas?.distribusiAsprak ?? []);
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal", "Data Asprak gagal dimuat.");
    } finally {
      setLoadingAsprak(false);
    }
  };

  const toggleAsprak = (item: Asprak) => {
    setAsprakTerpilih((prev) =>
      prev.some((x) => x.uid === item.uid)
        ? prev.filter((x) => x.uid !== item.uid)
        : [...prev, item]
    );
  };

  const handleSimpanAsprak = async () => {
    if (!id) return;
    setLoadingSimpanAsprak(true);
    try {
      await simpanDistribusiAsprak(String(id), asprakTerpilih);
      Alert.alert("Berhasil", "Distribusi Asprak berhasil disimpan.");
      setShowAsprakModal(false);
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal", "Distribusi Asprak gagal disimpan.");
    } finally {
      setLoadingSimpanAsprak(false);
    }
  };

  // BUKA MODAL DISTRIBUSI PRAKTIKAN
  const handleBukaPraktikan = async () => {
    if (!id) return;
    setShowPraktikanModal(true);
    setLoadingPraktikan(true);
    try {
      const [users, kelas] = await Promise.all([
        getSemuaPraktikan(),
        getKelasPraktikumById(String(id)),
      ]);
      setDaftarPraktikan(users);
      setPraktikanTerpilih(kelas?.distribusiPraktikan ?? []);
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal", "Data praktikan gagal dimuat.");
    } finally {
      setLoadingPraktikan(false);
    }
  };

  const togglePraktikan = (item: Praktikan) => {
    setPraktikanTerpilih((prev) =>
      prev.some((x) => x.uid === item.uid)
        ? prev.filter((x) => x.uid !== item.uid)
        : [...prev, item]
    );
  };

  const handleSimpanPraktikan = async () => {
    if (!id) return;
    setLoadingSimpanPraktikan(true);
    try {
      await simpanDistribusiPraktikan(String(id), praktikanTerpilih);
      Alert.alert("Berhasil", "Distribusi praktikan berhasil disimpan.");
      setShowPraktikanModal(false);
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal", "Distribusi praktikan gagal disimpan.");
    } finally {
      setLoadingSimpanPraktikan(false);
    }
  };
    return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons
            name="arrow-back"
            size={23}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>
            Detail Kelas Praktikum
          </Text>

          <Text style={styles.headerSubtitle}>
            Pengelolaan kelas
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* INFORMASI KELAS */}
        <View style={styles.courseCard}>
          <View style={styles.courseIcon}>
            <Ionicons
              name="people-outline"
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

          <View style={styles.divider} />

          <Text style={styles.courseLabel}>
            Nama Kelas
          </Text>

          <Text style={styles.className}>
            {namaKelas}
          </Text>
        </View>

        {/* PENGELOLAAN */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Pengelolaan Kelas
          </Text>

          <Text style={styles.sectionSubtitle}>
            Kelola jadwal, laboratorium, Asprak, dan praktikan
            pada kelas praktikum ini.
          </Text>

          <View style={styles.featureCard}>
            {/* JADWAL */}
            <FeatureItem
              icon="calendar-outline"
              title="Jadwal & Laboratorium"
              description="Mengatur hari, waktu, dan laboratorium"
              onPress={() => setShowJadwalModal(true)}
            />

            <View style={styles.separator} />

            {/* DISTRIBUSI ASPRAK */}
            <FeatureItem
              icon="person-outline"
              title="Distribusi Asprak"
              description="Mengatur Asprak yang bertanggung jawab"
              onPress={handleBukaAsprak}
            />

            <View style={styles.separator} />

            {/* DISTRIBUSI PRAKTIKAN */}
            <FeatureItem
              icon="people-outline"
              title="Distribusi Praktikan"
              description="Mengatur praktikan pada kelas praktikum"
              onPress={handleBukaPraktikan}
            />
          </View>
        </View>
      </ScrollView>

      {/* MODAL FORM JADWAL */}
      <Modal
        transparent
        visible={showJadwalModal}
        animationType="slide"
        onRequestClose={() => setShowJadwalModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowJadwalModal(false)}
          />

          <View style={styles.formModal}>
            {/* MODAL HEADER */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderIcon}>
                <Ionicons
                  name="calendar-outline"
                  size={24}
                  color="#BDA7FF"
                />
              </View>

              <View style={styles.modalHeaderContent}>
                <Text style={styles.modalTitle}>
                  Jadwal & Laboratorium
                </Text>

                <Text style={styles.modalSubtitle}>
                  {namaKelas}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowJadwalModal(false)}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color="#AFA4CC"
                />
              </TouchableOpacity>
            </View>

            <View style={styles.modalDivider} />

            {/* FORM CONTENT */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.formContent}
            >
              {/* HARI */}
              <Text style={styles.formLabel}>
                Hari Praktikum
              </Text>

              <TouchableOpacity
                style={styles.dropdown}
                activeOpacity={0.8}
                onPress={() => setShowHariModal(true)}
              >
                <View style={styles.dropdownContent}>
                  <Ionicons
                    name="calendar"
                    size={18}
                    color="#BDA7FF"
                  />

                  <Text
                    style={[
                      styles.dropdownText,
                      !hari && styles.placeholderText,
                    ]}
                  >
                    {hari || "Pilih hari"}
                  </Text>
                </View>

                <Ionicons
                  name="chevron-down"
                  size={20}
                  color="#AFA4CC"
                />
              </TouchableOpacity>

              {/* WAKTU */}
              <Text style={styles.formLabel}>
                Waktu Praktikum
              </Text>

              <View style={styles.timeRow}>
                <View style={styles.timeColumn}>
                  <TimePicker
                    label="Jam Mulai"
                    type="mulai"
                    value={jamMulai}
                    onChange={setJamMulai}
                  />
                </View>

                <View style={styles.timeColumn}>
                  <TimePicker
                    label="Jam Selesai"
                    type="selesai"
                    value={jamSelesai}
                    onChange={setJamSelesai}
                  />
                </View>
              </View>

              {/* LABORATORIUM */}
              <Text style={styles.formLabel}>
                Laboratorium
              </Text>

              <Text style={styles.labSubtitle}>
                Pilih laboratorium untuk kelas ini
              </Text>

              <View style={styles.labContainer}>
                {laboratoriumList
                  .filter((lab) => lab.aktif)
                  .map((lab) => {
                    const selected =
                      laboratoriumId === lab.id;

                    return (
                      <TouchableOpacity
                        key={lab.id}
                        activeOpacity={0.8}
                        style={[
                          styles.labChip,
                          selected && styles.labChipSelected,
                        ]}
                        onPress={() => {
                          setLaboratoriumId(lab.id);
                          setLaboratoriumNama(lab.nama);
                        }}
                      >
                        <Ionicons
                          name="desktop-outline"
                          size={17}
                          color={
                            selected
                              ? "#FFFFFF"
                              : "#BDA7FF"
                          }
                        />

                        <Text
                          style={[
                            styles.labChipText,
                            selected &&
                              styles.labChipTextSelected,
                          ]}
                        >
                          {lab.nama}
                        </Text>

                        {selected && (
                          <Ionicons
                            name="checkmark-circle"
                            size={17}
                            color="#FFFFFF"
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
              </View>

              {/* LAB TERPILIH */}
              {laboratoriumNama !== "" && (
                <View style={styles.selectedLabInfo}>
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color="#BDA7FF"
                  />

                  <Text style={styles.selectedLabText}>
                    {laboratoriumNama}
                  </Text>
                </View>
              )}

              {/* BUTTON SIMPAN */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={loadingJadwal}
                onPress={handleSimpanJadwal}
                style={styles.saveButtonWrapper}
              >
                <LinearGradient
                  colors={["#7651C9", "#49358B"]}
                  style={styles.saveButton}
                >
                  <Ionicons
                    name="save-outline"
                    size={20}
                    color="#FFFFFF"
                  />

                  <Text style={styles.saveButtonText}>
                    {loadingJadwal
                      ? "Menyimpan..."
                      : "Simpan Jadwal"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
            {/* MODAL PILIH HARI */}
      <Modal
        transparent
        visible={showHariModal}
        animationType="fade"
        onRequestClose={() => setShowHariModal(false)}
      >
        <View style={styles.dayModalOverlay}>
          <TouchableOpacity
            style={styles.dayModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowHariModal(false)}
          />

          <View style={styles.dayModalCard}>
            <View style={styles.dayModalHeader}>
              <View>
                <Text style={styles.dayModalTitle}>
                  Pilih Hari
                </Text>

                <Text style={styles.dayModalSubtitle}>
                  Hari pelaksanaan praktikum
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setShowHariModal(false)}
              >
                <Ionicons
                  name="close"
                  size={23}
                  color="#AFA4CC"
                />
              </TouchableOpacity>
            </View>

            {HARI.map((item) => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.hariOption,
                  hari === item && styles.hariOptionSelected,
                ]}
                onPress={() => {
                  setHari(item);
                  setShowHariModal(false);
                }}
              >
                <Text
                  style={[
                    styles.hariOptionText,
                    hari === item &&
                      styles.hariOptionTextSelected,
                  ]}
                >
                  {item}
                </Text>

                {hari === item && (
                  <Ionicons
                    name="checkmark-circle"
                    size={21}
                    color="#BDA7FF"
                  />
                )}
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.dayModalClose}
              onPress={() => setShowHariModal(false)}
            >
              <Text style={styles.dayModalCloseText}>
                Tutup
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL DISTRIBUSI ASPRAK */}
      <Modal
        transparent
        visible={showAsprakModal}
        animationType="slide"
        onRequestClose={() => setShowAsprakModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowAsprakModal(false)}
          />

          <View style={styles.selectionModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderIcon}>
                <Ionicons
                  name="person-outline"
                  size={24}
                  color="#BDA7FF"
                />
              </View>

              <View style={styles.modalHeaderContent}>
                <Text style={styles.modalTitle}>
                  Distribusi Asprak
                </Text>

                <Text style={styles.modalSubtitle}>
                  {namaKelas}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowAsprakModal(false)}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color="#AFA4CC"
                />
              </TouchableOpacity>
            </View>

            <View style={styles.modalDivider} />

            <Text style={styles.selectionHint}>
              Pilih Asprak yang ditugaskan pada kelas ini.
            </Text>

            {loadingAsprak ? (
              <Text style={styles.emptyText}>
                Memuat data Asprak...
              </Text>
            ) : daftarAsprak.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada akun Asprak.
              </Text>
            ) : (
              <ScrollView style={styles.selectionList}>
                {daftarAsprak.map((item) => {
                  const selected = asprakTerpilih.some(
                    (x) => x.uid === item.uid
                  );

                  return (
                    <TouchableOpacity
                      key={item.uid}
                      style={[
                        styles.userOption,
                        selected && styles.userOptionSelected,
                      ]}
                      onPress={() => toggleAsprak(item)}
                    >
                      <View style={styles.userInfo}>
                        <Text style={styles.userName}>
                          {item.nama}
                        </Text>

                        <Text style={styles.userMeta}>
                          {item.nim}
                        </Text>

                        <Text style={styles.userMeta}>
                          {item.email}
                        </Text>
                      </View>

                      <Ionicons
                        name={
                          selected
                            ? "checkbox"
                            : "square-outline"
                        }
                        size={24}
                        color={
                          selected
                            ? "#BDA7FF"
                            : "#AFA4CC"
                        }
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <Text style={styles.selectedCount}>
              {asprakTerpilih.length} Asprak dipilih
            </Text>

            <TouchableOpacity
              disabled={loadingSimpanAsprak}
              onPress={handleSimpanAsprak}
              style={styles.saveButtonWrapper}
            >
              <LinearGradient
                colors={["#7651C9", "#49358B"]}
                style={styles.saveButton}
              >
                <Ionicons
                  name="save-outline"
                  size={20}
                  color="#FFFFFF"
                />

                <Text style={styles.saveButtonText}>
                  {loadingSimpanAsprak
                    ? "Menyimpan..."
                    : "Simpan Distribusi"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL DISTRIBUSI PRAKTIKAN */}
      <Modal
        transparent
        visible={showPraktikanModal}
        animationType="slide"
        onRequestClose={() => setShowPraktikanModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowPraktikanModal(false)}
          />

          <View style={styles.selectionModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderIcon}>
                <Ionicons
                  name="people-outline"
                  size={24}
                  color="#BDA7FF"
                />
              </View>

              <View style={styles.modalHeaderContent}>
                <Text style={styles.modalTitle}>
                  Distribusi Praktikan
                </Text>

                <Text style={styles.modalSubtitle}>
                  {namaKelas}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowPraktikanModal(false)}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color="#AFA4CC"
                />
              </TouchableOpacity>
            </View>

            <View style={styles.modalDivider} />

            <Text style={styles.selectionHint}>
              Pilih praktikan yang dimasukkan ke kelas ini.
            </Text>

            {loadingPraktikan ? (
              <Text style={styles.emptyText}>
                Memuat data praktikan...
              </Text>
            ) : daftarPraktikan.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada akun praktikan.
              </Text>
            ) : (
              <ScrollView style={styles.selectionList}>
                {daftarPraktikan.map((item) => {
                  const selected = praktikanTerpilih.some(
                    (x) => x.uid === item.uid
                  );

                  return (
                    <TouchableOpacity
                      key={item.uid}
                      style={[
                        styles.userOption,
                        selected && styles.userOptionSelected,
                      ]}
                      onPress={() => togglePraktikan(item)}
                    >
                      <View style={styles.userInfo}>
                        <Text style={styles.userName}>
                          {item.nama}
                        </Text>

                        <Text style={styles.userMeta}>
                          {item.nim}
                        </Text>

                        <Text style={styles.userMeta}>
                          {item.email}
                        </Text>
                      </View>

                      <Ionicons
                        name={
                          selected
                            ? "checkbox"
                            : "square-outline"
                        }
                        size={24}
                        color={
                          selected
                            ? "#BDA7FF"
                            : "#AFA4CC"
                        }
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <Text style={styles.selectedCount}>
              {praktikanTerpilih.length} praktikan dipilih
            </Text>

            <TouchableOpacity
              disabled={loadingSimpanPraktikan}
              onPress={handleSimpanPraktikan}
              style={styles.saveButtonWrapper}
            >
              <LinearGradient
                colors={["#7651C9", "#49358B"]}
                style={styles.saveButton}
              >
                <Ionicons
                  name="save-outline"
                  size={20}
                  color="#FFFFFF"
                />

                <Text style={styles.saveButtonText}>
                  {loadingSimpanPraktikan
                    ? "Menyimpan..."
                    : "Simpan Distribusi"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// FEATURE ITEM
function FeatureItem({
  icon,
  title,
  description,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.featureItem}
      activeOpacity={0.8}
      onPress={onPress}
    >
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
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
    container: {
    flex: 1,
    backgroundColor: "#1E1B35",
  },

  // HEADER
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

  // CONTENT
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },

  // COURSE CARD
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

  className: {
    color: "#BDA7FF",
    fontSize: 20,
    fontWeight: "700",
    marginTop: 6,
  },

  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginVertical: 20,
  },

  // SECTION
  section: {
    marginBottom: 25,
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
    marginBottom: 15,
    lineHeight: 20,
  },

  // FEATURE CARD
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

  // FORM MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },

  modalBackdrop: {
    flex: 1,
  },

  formModal: {
    backgroundColor: "#292542",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    maxHeight: "90%",
    paddingTop: 22,
    paddingHorizontal: 20,
    paddingBottom: 30,
  },

  selectionModal: {
    backgroundColor: "#292542",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    maxHeight: "85%",
    paddingTop: 22,
    paddingHorizontal: 20,
    paddingBottom: 30,
  },

  selectionHint: {
    color: "#AFA4CC",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
    marginBottom: 10,
  },

  selectionList: {
    maxHeight: 360,
  },

  userOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1E1B35",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 14,
    padding: 14,
    marginVertical: 5,
  },

  userOptionSelected: {
    borderColor: "#BDA7FF",
    backgroundColor: "rgba(118,81,201,0.18)",
  },

  userInfo: {
    flex: 1,
    marginRight: 12,
  },

  userName: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 14,
  },

  userMeta: {
    color: "#AFA4CC",
    fontSize: 12,
    marginTop: 4,
  },

  emptyText: {
    color: "#AFA4CC",
    textAlign: "center",
    paddingVertical: 25,
  },

  selectedCount: {
    color: "#BDA7FF",
    fontWeight: "600",
    marginTop: 12,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },

  modalHeaderIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#49358B",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  modalHeaderContent: {
    flex: 1,
  },

  modalTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },

  modalSubtitle: {
    color: "#AFA4CC",
    fontSize: 13,
    marginTop: 5,
  },

  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#1E1B35",
    alignItems: "center",
    justifyContent: "center",
  },

  modalDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginBottom: 5,
  },

  formContent: {
    paddingBottom: 15,
  },

  // FORM
  formLabel: {
    color: "#F0EDF9",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 10,
    marginTop: 16,
  },

  dropdown: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#1E1B35",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },

  dropdownContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  dropdownText: {
    color: "#FFFFFF",
    fontSize: 14,
  },

  placeholderText: {
    color: "#AFA4CC",
  },

  // TIME
  timeRow: {
    flexDirection: "row",
    gap: 12,
  },

  timeColumn: {
    flex: 1,
  },

  // LAB
  labSubtitle: {
    color: "#AFA4CC",
    fontSize: 12,
    marginTop: -4,
    marginBottom: 12,
  },

  labContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  labChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#1E1B35",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
  },

  labChipSelected: {
    backgroundColor: "#7651C9",
    borderColor: "#BDA7FF",
  },

  labChipText: {
    color: "#BDA7FF",
    fontSize: 13,
  },

  labChipTextSelected: {
    color: "#FFFFFF",
    fontWeight: "600",
  },

  selectedLabInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(118,81,201,0.12)",
    padding: 12,
    borderRadius: 12,
    marginTop: 15,
  },

  selectedLabText: {
    color: "#D8C9F9",
    fontSize: 13,
  },

  // BUTTON
  saveButtonWrapper: {
    marginTop: 25,
  },

  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 15,
    borderRadius: 14,
  },

  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  // DAY MODAL
  dayModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },

  dayModalBackdrop: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },

  dayModalCard: {
    backgroundColor: "#292542",
    width: "100%",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },

  dayModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  dayModalTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },

  dayModalSubtitle: {
    color: "#AFA4CC",
    fontSize: 12,
    marginTop: 4,
  },

  hariOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },

  hariOptionSelected: {
    backgroundColor: "rgba(118,81,201,0.12)",
    paddingHorizontal: 10,
    borderRadius: 12,
  },

  hariOptionText: {
    color: "#F0EDF9",
    fontSize: 15,
  },

  hariOptionTextSelected: {
    color: "#BDA7FF",
    fontWeight: "700",
  },

  dayModalClose: {
    backgroundColor: "#49358B",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 15,
  },

  dayModalCloseText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
});