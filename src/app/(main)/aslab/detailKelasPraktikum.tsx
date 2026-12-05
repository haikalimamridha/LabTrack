import TimePicker from "@/components/ui/timePicker";
import {
  getKelasPraktikumById,
  getSemuaAsprak,
  getSemuaPraktikan,
  simpanDistribusiAsprak,
  simpanDistribusiPraktikan,
  simpanJadwalKelasPraktikum,
  type Asprak,
  type Praktikan,
} from "@/services/kelasPraktikumService";
import { listenSemuaLaboratorium } from "@/services/laboratoriumService";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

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
  const [loadingImport, setLoadingImport] = useState<"asprak" | "praktikan" | null>(null);
  const [kelasSnapshot, setKelasSnapshot] = useState<any>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  useEffect(() => {
    const loadOverview = async () => {
      if (!id) return;
      try {
        setLoadingOverview(true);
        const kelas = await getKelasPraktikumById(String(id));
        setKelasSnapshot(kelas);
      } catch (error) {
        console.error("Gagal memuat detail kelas:", error);
      } finally {
        setLoadingOverview(false);
      }
    };
    loadOverview();
  }, [id]);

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
      const updatedKelas = await getKelasPraktikumById(String(id));
      setKelasSnapshot(updatedKelas);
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
      const updatedKelas = await getKelasPraktikumById(String(id));
      setKelasSnapshot(updatedKelas);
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
      const merged = new Map<string, Praktikan>();

      users.forEach((user) => {
        merged.set(user.nim.trim(), { ...user, statusAkun: "terdaftar" });
      });

      (kelas?.distribusiPraktikan ?? []).forEach((entry) => {
        const nimKey = entry.nim.trim();
        const registered = merged.get(nimKey);
        merged.set(nimKey, {
          ...entry,
          ...(registered ?? {}),
          uid: registered?.uid ?? entry.uid ?? null,
          statusAkun: registered?.uid || entry.uid
            ? "terdaftar"
            : "belum_terdaftar",
        });
      });

      setDaftarPraktikan([...merged.values()]);
      setPraktikanTerpilih(kelas?.distribusiPraktikan ?? []);
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal", "Data praktikan gagal dimuat.");
    } finally {
      setLoadingPraktikan(false);
    }
  };

  const togglePraktikan = (item: Praktikan) => {
    const nimKey = item.nim.trim();
    setPraktikanTerpilih((prev) =>
      prev.some((x) => x.nim.trim() === nimKey)
        ? prev.filter((x) => x.nim.trim() !== nimKey)
        : [...prev, item]
    );
  };

  const handleSimpanPraktikan = async () => {
    if (!id) return;
    setLoadingSimpanPraktikan(true);
    try {
      await simpanDistribusiPraktikan(String(id), praktikanTerpilih);
      const updatedKelas = await getKelasPraktikumById(String(id));
      setKelasSnapshot(updatedKelas);
      Alert.alert("Berhasil", "Distribusi praktikan berhasil disimpan.");
      setShowPraktikanModal(false);
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal", "Distribusi praktikan gagal disimpan.");
    } finally {
      setLoadingSimpanPraktikan(false);
    }
  };
  
  // IMPORT CSV: Praktikan tanpa akun tetap bisa dimasukkan sebagai pending.
  // Asprak wajib sudah memiliki akun.
  const handleImportCSV = async (role: "asprak" | "praktikan") => {
    try {
      setLoadingImport(role);
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "application/vnd.ms-excel", "text/plain"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const content = await FileSystem.readAsStringAsync(result.assets[0].uri);
      const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
      if (lines.length < 2) {
        Alert.alert("CSV kosong", "File CSV tidak memiliki data pengguna.");
        return;
      }

      const parseLine = (line: string) => {
        const cells: string[] = [];
        let cell = "", quoted = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (quoted && line[i + 1] === '"') { cell += '"'; i++; }
            else quoted = !quoted;
          } else if (ch === "," && !quoted) {
            cells.push(cell.trim()); cell = "";
          } else {
            cell += ch;
          }
        }
        cells.push(cell.trim());
        return cells;
      };

      const rows = lines.map(parseLine);
      const headers = rows[0].map((h) => h.toLowerCase().trim());
      const hasHeader = headers.includes("nim");
      const nimIndex = hasHeader ? headers.indexOf("nim") : 0;
      const namaIndex = hasHeader ? headers.indexOf("nama") : -1;
      const emailIndex = hasHeader ? headers.indexOf("email") : -1;
      const dataRows = rows.slice(hasHeader ? 1 : 0);

      const registeredUsers = role === "asprak" ? daftarAsprak : daftarPraktikan;
      const registeredByNim = new Map(
        registeredUsers.filter((user) => !!user.uid).map((user) => [user.nim.trim(), user])
      );

      const additions: (Asprak | Praktikan)[] = [];
      const missing: string[] = [];
      const pending: string[] = [];
      const seen = new Set<string>();

      dataRows.forEach((row) => {
        const nim = (row[nimIndex] ?? "").trim();
        if (!nim || seen.has(nim)) return;
        seen.add(nim);

        const registered = registeredByNim.get(nim);
        if (registered) {
          additions.push(registered);
          return;
        }

        if (role === "asprak") {
          missing.push(nim);
          return;
        }

        const nama = namaIndex >= 0 ? (row[namaIndex] ?? "").trim() : "";
        const email = emailIndex >= 0 ? (row[emailIndex] ?? "").trim() : "";
        if (!nama) {
          missing.push(`${nim} (nama belum diisi)`);
          return;
        }

        additions.push({
          uid: null,
          nim,
          nama,
          email,
          statusAkun: "belum_terdaftar",
        } as Praktikan);
        pending.push(nim);
      });

      if (role === "asprak") {
        setAsprakTerpilih((prev) => {
          const map = new Map(prev.map((user) => [user.uid, user]));
          (additions as Asprak[]).forEach((user) => map.set(user.uid, user));
          return [...map.values()];
        });
      } else {
        setDaftarPraktikan((prev) => {
          const map = new Map(prev.map((user) => [user.nim.trim(), user]));
          (additions as Praktikan[]).forEach((user) => map.set(user.nim.trim(), user));
          return [...map.values()];
        });
        setPraktikanTerpilih((prev) => {
          const map = new Map(prev.map((user) => [user.nim.trim(), user]));
          (additions as Praktikan[]).forEach((user) => map.set(user.nim.trim(), user));
          return [...map.values()];
        });
      }

      if (!additions.length) {
        Alert.alert(
          "Tidak ada data yang dapat diimpor",
          `Tidak ada akun yang cocok.${missing.length ? `\nNIM dilewati: ${missing.slice(0, 8).join(", ")}` : ""}`
        );
        return;
      }

      Alert.alert(
        "Import selesai",
        `${additions.length} data ditambahkan ke pilihan.` +
          (pending.length ? `\n${pending.length} Praktikan ditandai belum memiliki akun.` : "") +
          (missing.length ? `\nData dilewati: ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? ", ..." : ""}` : "")
      );
    } catch (error) {
      console.error("Import CSV gagal:", error);
      Alert.alert("Gagal membaca CSV", "Pastikan file menggunakan kolom nim,nama,email.");
    } finally {
      setLoadingImport(null);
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

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* OVERVIEW KELAS */}
        <View style={styles.overviewHero}>
          <Text style={styles.overviewLabel}>MATA PRAKTIKUM</Text>
          <Text style={styles.overviewCourse}>{namaMataPraktikum}</Text>
          <Text style={styles.overviewClass}>{namaKelas}</Text>
          <View style={styles.overviewStatsRow}>
            <View style={styles.overviewStat}>
              <Ionicons name="people-outline" size={18} color="#D8C9F9" />
              <Text style={styles.overviewStatText}>{kelasSnapshot?.distribusiPraktikan?.length ?? 0} Praktikan</Text>
            </View>
            <View style={styles.overviewStat}>
              <Ionicons name="person-outline" size={18} color="#D8C9F9" />
              <Text style={styles.overviewStatText}>{kelasSnapshot?.distribusiAsprak?.length ?? 0} Asprak</Text>
            </View>
          </View>
        </View>

        {/* JADWAL */}
        <View style={styles.overviewCard}>
          <View style={styles.overviewCardHeading}>
            <View style={styles.overviewIcon}><Ionicons name="calendar-outline" size={21} color="#BDA7FF" /></View>
            <View style={{flex: 1}}><Text style={styles.overviewCardTitle}>Jadwal Praktikum</Text><Text style={styles.overviewCardSub}>Hari, waktu, dan lokasi</Text></View>
            <TouchableOpacity onPress={() => setShowJadwalModal(true)} style={styles.editPill}><Ionicons name="create-outline" size={16} color="#D8C9F9"/><Text style={styles.editPillText}>Edit</Text></TouchableOpacity>
          </View>
          {loadingOverview ? <Text style={styles.overviewEmpty}>Memuat informasi kelas...</Text> : kelasSnapshot?.jadwal ? (
            <View style={styles.scheduleDetails}>
              <Text style={styles.scheduleDay}>{kelasSnapshot.jadwal.hari}</Text>
              <Text style={styles.scheduleTime}>{kelasSnapshot.jadwal.jamMulai} – {kelasSnapshot.jadwal.jamSelesai}</Text>
              <View style={styles.scheduleLab}><Ionicons name="location-outline" size={17} color="#BDA7FF"/><Text style={styles.scheduleLabText}>{kelasSnapshot.jadwal.laboratoriumNama || "Laboratorium belum ditentukan"}</Text></View>
            </View>
          ) : <Text style={styles.overviewEmpty}>Jadwal belum ditentukan.</Text>}
        </View>

        {/* ASPRAK */}
        <View style={styles.overviewCard}>
          <View style={styles.overviewCardHeading}>
            <View style={styles.overviewIcon}><Ionicons name="person-outline" size={21} color="#BDA7FF" /></View>
            <View style={{flex: 1}}><Text style={styles.overviewCardTitle}>Asprak</Text><Text style={styles.overviewCardSub}>{kelasSnapshot?.distribusiAsprak?.length ?? 0} Asprak ditugaskan</Text></View>
            <TouchableOpacity onPress={handleBukaAsprak} style={styles.editPill}><Ionicons name="settings-outline" size={16} color="#D8C9F9"/><Text style={styles.editPillText}>Kelola</Text></TouchableOpacity>
          </View>
          {loadingOverview ? <Text style={styles.overviewEmpty}>Memuat...</Text> : (kelasSnapshot?.distribusiAsprak?.length ?? 0) === 0 ? <Text style={styles.overviewEmpty}>Belum ada Asprak ditugaskan.</Text> : (kelasSnapshot.distribusiAsprak.slice(0,3).map((item: Asprak, index: number) => (
            <View key={item.uid || index} style={styles.personRow}><View style={styles.personAvatar}><Ionicons name="person" size={17} color="#D8C9F9"/></View><View style={{flex:1}}><Text style={styles.personName}>{item.nama}</Text><Text style={styles.personNim}>{item.nim}</Text></View></View>
          )))}
          {(kelasSnapshot?.distribusiAsprak?.length ?? 0) > 3 && <Text style={styles.moreInfo}>+ {kelasSnapshot.distribusiAsprak.length - 3} Asprak lainnya</Text>}
        </View>

        {/* PRAKTIKAN */}
        <View style={styles.overviewCard}>
          <View style={styles.overviewCardHeading}>
            <View style={styles.overviewIcon}><Ionicons name="people-outline" size={21} color="#BDA7FF" /></View>
            <View style={{flex: 1}}><Text style={styles.overviewCardTitle}>Praktikan</Text><Text style={styles.overviewCardSub}>{kelasSnapshot?.distribusiPraktikan?.length ?? 0} praktikan terdaftar</Text></View>
            <TouchableOpacity onPress={handleBukaPraktikan} style={styles.editPill}><Ionicons name="settings-outline" size={16} color="#D8C9F9"/><Text style={styles.editPillText}>Kelola</Text></TouchableOpacity>
          </View>
          {loadingOverview ? <Text style={styles.overviewEmpty}>Memuat...</Text> : (kelasSnapshot?.distribusiPraktikan?.length ?? 0) === 0 ? <Text style={styles.overviewEmpty}>Belum ada praktikan di kelas ini.</Text> : (kelasSnapshot.distribusiPraktikan.slice(0,3).map((item: Praktikan, index: number) => (
            <View key={item.uid || index} style={styles.personRow}><View style={styles.personAvatar}><Ionicons name="person" size={17} color="#D8C9F9"/></View><View style={{flex:1}}><Text style={styles.personName}>{item.nama}</Text><Text style={styles.personNim}>{item.nim}</Text>{!item.uid && <Text style={styles.personNim}>Akun belum terdaftar</Text>}</View></View>
          )))}
          {(kelasSnapshot?.distribusiPraktikan?.length ?? 0) > 3 && <Text style={styles.moreInfo}>+ {kelasSnapshot.distribusiPraktikan.length - 3} praktikan lainnya</Text>}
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
                    startTime={jamMulai}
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

            <TouchableOpacity style={styles.importButton} onPress={() => handleImportCSV("asprak")} disabled={loadingImport === "asprak"}>
              <Ionicons name="document-text-outline" size={19} color="#BDA7FF" />
              <Text style={styles.importButtonText}>{loadingImport === "asprak" ? "Membaca CSV..." : "Import CSV berdasarkan NIM"}</Text>
            </TouchableOpacity>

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

            <TouchableOpacity style={styles.importButton} onPress={() => handleImportCSV("praktikan")} disabled={loadingImport === "praktikan"}>
              <Ionicons name="document-text-outline" size={19} color="#BDA7FF" />
              <Text style={styles.importButtonText}>{loadingImport === "praktikan" ? "Membaca CSV..." : "Import CSV berdasarkan NIM"}</Text>
            </TouchableOpacity>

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
                    (x) => x.nim.trim() === item.nim.trim()
                  );

                  return (
                    <TouchableOpacity
                      key={item.uid ?? item.nim}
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
                          {item.email || "Email belum tersedia"}
                        </Text>
                        <Text style={styles.userMeta}>
                          {item.uid ? "Akun sudah terdaftar" : "Akun belum terdaftar"}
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

  importButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, borderWidth: 1, borderColor: "#7651C9", borderRadius: 12, paddingVertical: 12, marginBottom: 12, backgroundColor: "rgba(118,81,201,0.12)" },
  importButtonText: { color: "#D8C9F9", fontSize: 13, fontWeight: "600" },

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

  // DETAIL KELAS OVERVIEW
  overviewHero: { backgroundColor: "#512DA8", borderRadius: 22, padding: 22, marginBottom: 18 },
  overviewLabel: { color: "#D8C9F9", fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  overviewCourse: { color: "#FFFFFF", fontSize: 20, fontWeight: "700", marginTop: 7 },
  overviewClass: { color: "#FFFFFF", fontSize: 28, fontWeight: "800", marginTop: 4 },
  overviewStatsRow: { flexDirection: "row", gap: 12, marginTop: 18 },
  overviewStat: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  overviewStatText: { color: "#FFFFFF", fontWeight: "600", fontSize: 13 },
  overviewCard: { backgroundColor: "#292542", borderRadius: 20, padding: 17, marginBottom: 16, borderWidth: 1, borderColor: "rgba(255,255,255,0.07)" },
  overviewCardHeading: { flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 11 },
  overviewIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#49358B", alignItems: "center", justifyContent: "center" },
  overviewCardTitle: { color: "#F0EDF9", fontWeight: "700", fontSize: 15 },
  overviewCardSub: { color: "#AFA4CC", fontSize: 12, marginTop: 3 },
  editPill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(118,81,201,0.2)", borderWidth: 1, borderColor: "rgba(189,167,255,0.25)", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  editPillText: { color: "#D8C9F9", fontSize: 12, fontWeight: "600" },
  overviewEmpty: { color: "#AFA4CC", fontSize: 13, paddingVertical: 8 },
  scheduleDetails: { backgroundColor: "#1E1B35", borderRadius: 15, padding: 15 },
  scheduleDay: { color: "#BDA7FF", fontSize: 15, fontWeight: "700" },
  scheduleTime: { color: "#FFFFFF", fontSize: 20, fontWeight: "700", marginTop: 5 },
  scheduleLab: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 12 },
  scheduleLabText: { color: "#D8C9F9", fontSize: 13 },
  personRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" },
  personAvatar: { width: 35, height: 35, borderRadius: 12, backgroundColor: "#49358B", alignItems: "center", justifyContent: "center" },
  personName: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  personNim: { color: "#AFA4CC", fontSize: 12, marginTop: 3 },
  moreInfo: { color: "#BDA7FF", fontSize: 12, fontWeight: "600", marginTop: 12 },
});