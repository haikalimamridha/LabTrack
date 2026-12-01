
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { tambahKelasPraktikum } from "@/services/kelasPraktikumService";

type KelasPreview = {
  id: number;
  nama: string;
  diterima: boolean;
};

export default function TambahKelasScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const namaMataPraktikum = String(params.nama ?? "");
  const mataPraktikumId = String(params.id ?? "");

  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [namaKelas, setNamaKelas] = useState("");
  const [gracePeriod, setGracePeriod] = useState("10");
  const [csvText, setCsvText] = useState("");
  const [preview, setPreview] = useState<KelasPreview[]>([]);
  const [previewShown, setPreviewShown] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSingleSubmit = async () => {
    const nama = namaKelas.trim();
    const gracePeriodValue = Number(gracePeriod);

    if (!nama) {
      Alert.alert("Input belum lengkap", "Nama kelas harus diisi.");
      return;
    }

    if (!mataPraktikumId) {
      Alert.alert(
        "Error",
        "ID mata praktikum tidak ditemukan."
      );
      return;
    }

    if (
      gracePeriod.trim() === "" ||
      !Number.isInteger(gracePeriodValue) ||
      gracePeriodValue < 0
    ) {
      Alert.alert(
        "Input tidak valid",
        "Grace Period harus berupa angka bulat dan tidak boleh negatif."
      );
      return;
    }

    setSaving(true);

    try {
      await tambahKelasPraktikum({
        nama,
        kode: nama,
        mataPraktikumId,
        gracePeriod: gracePeriodValue,
      });

      Alert.alert(
        "Berhasil",
        `Kelas ${nama} berhasil ditambahkan ke ${namaMataPraktikum}.`,
        [
          {
            text: "OK",
            onPress: () => {
              setNamaKelas("");
              setGracePeriod("10");
            },
          },
        ]
      );
    } catch (error: any) {
      Alert.alert(
        "Gagal menambahkan kelas",
        error?.message ?? "Terjadi kesalahan saat menyimpan data."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePreview = () => {
    const rows = csvText
      .split("\n")
      .map((row) => row.trim())
      .filter((row) => row.length > 0);

    if (rows.length === 0) {
      Alert.alert("Data kosong", "Masukkan daftar nama kelas terlebih dahulu.");
      return;
    }

    const parsed: KelasPreview[] = rows.map((row, index) => ({
      id: index,
      nama: row.replace(/^["']|["']$/g, "").trim(),
      diterima: true,
    }));

    setPreview(parsed);
    setPreviewShown(true);
  };

  const toggleAccepted = (id: number) => {
    setPreview((current) =>
      current.map((item) =>
        item.id === id ? { ...item, diterima: !item.diterima } : item
      )
    );
  };

  const handleBulkSubmit = () => {
    const accepted = preview.filter((item) => item.diterima);

    if (accepted.length === 0) {
      Alert.alert("Tidak ada data", "Pilih setidaknya satu kelas.");
      return;
    }

    Alert.alert(
      "Preview Bulk Insert",
      `${accepted.length} kelas dipilih untuk ditambahkan ke ${namaMataPraktikum}. Data belum disimpan ke Firebase.`
    );
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </TouchableOpacity>

        <View>
          <Text style={styles.headerTitle}>Tambah Kelas Praktikum</Text>
          <Text style={styles.headerSubtitle}>
            Tambahkan kelas ke mata praktikum
          </Text>
        </View>
      </View>

      {/* CONTENT */}
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* MATA PRAKTIKUM */}
        <View style={styles.courseCard}>
          <View style={styles.courseIcon}>
            <Ionicons name="book-outline" size={23} color="#BDA7FF" />
          </View>

          <View style={styles.courseInfo}>
            <Text style={styles.label}>MATA PRAKTIKUM</Text>
            <Text style={styles.courseName}>
              {namaMataPraktikum || "Mata Praktikum"}
            </Text>
          </View>
        </View>

        {/* MODE */}
        <View style={styles.modeContainer}>
          <TouchableOpacity
            style={[
              styles.modeButton,
              mode === "single" && styles.activeMode,
            ]}
            onPress={() => {
              setMode("single");
              setPreviewShown(false);
            }}
            activeOpacity={0.8}
          >
            <Ionicons
              name="add-circle-outline"
              size={20}
              color={mode === "single" ? "#BDA7FF" : "#AFA4CC"}
            />

            <Text
              style={[
                styles.modeText,
                mode === "single" && styles.activeModeText,
              ]}
            >
              Single Insert
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.modeButton,
              mode === "bulk" && styles.activeMode,
            ]}
            onPress={() => {
              setMode("bulk");
              setPreviewShown(false);
            }}
            activeOpacity={0.8}
          >
            <Ionicons
              name="layers-outline"
              size={20}
              color={mode === "bulk" ? "#BDA7FF" : "#AFA4CC"}
            />

            <Text
              style={[
                styles.modeText,
                mode === "bulk" && styles.activeModeText,
              ]}
            >
              Bulk Insert
            </Text>
          </TouchableOpacity>
        </View>

        {/* SINGLE INSERT */}
        {mode === "single" && (
          <View style={styles.formCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons
                  name="person-add-outline"
                  size={21}
                  color="#BDA7FF"
                />
              </View>

              <View>
                <Text style={styles.sectionTitle}>
                  Tambah Satu Kelas
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Masukkan nama atau kode kelas
                </Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>Nama / Kode Kelas</Text>

            <View style={styles.inputContainer}>
              <Ionicons
                name="people-outline"
                size={19}
                color="#AFA4CC"
              />

              <TextInput
                style={styles.input}
                placeholder="Contoh: PBO-A1"
                placeholderTextColor="#8F83AD"
                value={namaKelas}
                onChangeText={setNamaKelas}
              />
            </View>

            {/* GRACE PERIOD */}
            <Text style={styles.fieldLabel}>
              Grace Period (Menit)
            </Text>

            <View style={styles.inputContainer}>
              <Ionicons
                name="time-outline"
                size={19}
                color="#AFA4CC"
              />

              <TextInput
                style={styles.input}
                placeholder="Contoh: 10"
                placeholderTextColor="#8F83AD"
                value={gracePeriod}
                onChangeText={(text) => {
                  if (/^\d*$/.test(text)) {
                    setGracePeriod(text);
                  }
                }}
                keyboardType="numeric"
              />
            </View>

            <Text style={styles.gracePeriodHint}>
              Batas toleransi keterlambatan praktikan dalam menit.
            </Text>

            <TouchableOpacity
              style={[styles.primaryButton, saving && { opacity: 0.6 }]}
              onPress={handleSingleSubmit}
              disabled={saving}
              activeOpacity={0.8}
            >
              <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
              <Text style={styles.primaryButtonText}>
                {saving ? "Menyimpan..." : "Tambah Kelas"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* BULK INSERT */}
        {mode === "bulk" && (
          <View style={styles.formCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons
                  name="documents-outline"
                  size={21}
                  color="#BDA7FF"
                />
              </View>

              <View>
                <Text style={styles.sectionTitle}>
                  Tambah Banyak Kelas
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Masukkan beberapa kelas sekaligus
                </Text>
              </View>
            </View>

            <View style={styles.infoBox}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color="#BDA7FF"
              />

              <Text style={styles.infoText}>
                Masukkan satu nama kelas pada setiap baris.
              </Text>
            </View>

            <Text style={styles.fieldLabel}>Daftar Nama Kelas</Text>

            <TextInput
              style={styles.multilineInput}
              placeholder={"PBO-A1\nPBO-A2\nPBO-B1\nPBO-B2"}
              placeholderTextColor="#8F83AD"
              value={csvText}
              onChangeText={(text) => {
                setCsvText(text);
                setPreviewShown(false);
              }}
              multiline
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleGeneratePreview}
              activeOpacity={0.8}
            >
              <Ionicons name="eye-outline" size={20} color="#FFFFFF" />
              <Text style={styles.primaryButtonText}>
                Tampilkan Preview
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* BULK PREVIEW */}
        {mode === "bulk" && previewShown && (
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <View>
                <Text style={styles.sectionTitle}>Preview Data</Text>
                <Text style={styles.sectionSubtitle}>
                  Periksa data sebelum diproses
                </Text>
              </View>

              <View style={styles.countBadge}>
                <Text style={styles.countText}>
                  {preview.filter((item) => item.diterima).length} dipilih
                </Text>
              </View>
            </View>

            {preview.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.previewRow,
                  !item.diterima && styles.rejectedRow,
                ]}
              >
                <View style={styles.previewNameContainer}>
                  <View
                    style={[
                      styles.rowIcon,
                      !item.diterima && styles.rejectedRowIcon,
                    ]}
                  >
                    <Ionicons
                      name="people-outline"
                      size={18}
                      color={item.diterima ? "#BDA7FF" : "#8F83AD"}
                    />
                  </View>

                  <Text
                    style={[
                      styles.previewName,
                      !item.diterima && styles.rejectedText,
                    ]}
                  >
                    {item.nama}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.acceptButton,
                    !item.diterima && styles.rejectButton,
                  ]}
                  onPress={() => toggleAccepted(item.id)}
                >
                  <Ionicons
                    name={item.diterima ? "checkmark" : "close"}
                    size={20}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleBulkSubmit}
              activeOpacity={0.8}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={20}
                color="#FFFFFF"
              />

              <Text style={styles.primaryButtonText}>
                Simulasikan Penambahan
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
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
    paddingHorizontal: 20,
    paddingTop: 25,
    paddingBottom: 40,
  },

  courseCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#292542",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
  },

  courseIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#49358B",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  courseInfo: {
    flex: 1,
  },

  label: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: "#AFA4CC",
    marginBottom: 6,
  },

  courseName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  modeContainer: {
    flexDirection: "row",
    backgroundColor: "#292542",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 15,
    padding: 5,
    marginBottom: 20,
  },

  modeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 11,
    gap: 8,
  },

  activeMode: {
    backgroundColor: "#49358B",
  },

  modeText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#AFA4CC",
  },

  activeModeText: {
    color: "#FFFFFF",
  },

  formCard: {
    backgroundColor: "#292542",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    padding: 18,
    borderRadius: 18,
    marginBottom: 20,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 22,
  },

  sectionIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: "#49358B",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#F0EDF9",
  },

  sectionSubtitle: {
    fontSize: 12,
    color: "#AFA4CC",
    marginTop: 5,
  },

  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#F0EDF9",
    marginBottom: 10,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 18,
    backgroundColor: "#1E1B35",
  },

  input: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 10,
    fontSize: 14,
    color: "#FFFFFF",
  },

  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#49358B",
    padding: 12,
    borderRadius: 12,
    marginBottom: 18,
    gap: 9,
  },

  infoText: {
    flex: 1,
    fontSize: 12,
    color: "#E0D5FF",
    lineHeight: 18,
  },

  multilineInput: {
    minHeight: 150,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: "#FFFFFF",
    backgroundColor: "#1E1B35",
    marginBottom: 18,
  },

  primaryButton: {
    backgroundColor: "#7651C9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    borderRadius: 12,
    gap: 9,
    marginTop: 5,
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  previewCard: {
    backgroundColor: "#292542",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    padding: 18,
    borderRadius: 18,
    marginBottom: 20,
  },

  previewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },

  countBadge: {
    backgroundColor: "#49358B",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },

  countText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#BDA7FF",
  },

  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.07)",
  },

  rejectedRow: {
    opacity: 0.5,
  },

  previewNameContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#49358B",
    alignItems: "center",
    justifyContent: "center",
  },

  rejectedRowIcon: {
    backgroundColor: "#3B3554",
  },

  previewName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },

  rejectedText: {
    color: "#AFA4CC",
    textDecorationLine: "line-through",
  },

  acceptButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "#458D75",
    alignItems: "center",
    justifyContent: "center",
  },

  rejectButton: {
    backgroundColor: "#B65B70",
  },

  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 5,
    marginTop: 2,
  },

  noteText: {
    flex: 1,
    fontSize: 12,
    color: "#AFA4CC",
    lineHeight: 19,
  },
  gracePeriodHint: {
    fontSize: 12,
    color: "#AFA4CC",
    marginTop: -12,
    marginBottom: 18,
    lineHeight: 18,
  },
});
