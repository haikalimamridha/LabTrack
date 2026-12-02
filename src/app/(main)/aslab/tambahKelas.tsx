import React, { useEffect, useMemo, useState } from "react";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import {
  View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  tambahKelasPraktikum,
  bulkTambahKelasDenganJadwal,
  type BulkKelasJadwalRow,
} from "@/services/kelasPraktikumService";
import {
  listenSemuaLaboratorium,
  type Laboratorium,
} from "@/services/laboratoriumService";

type PreviewRow = {
  id: number;
  kode: string;
  nama: string;
  gracePeriodText: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  laboratoriumKode: string;
  diterima: boolean;
};


const normalisasi = (v: string) => v.replace(/^\uFEFF/, "").trim().toLowerCase();
const normalisasiHeader = (v: string) =>
  v.replace(/^\uFEFF/, "").trim().toLowerCase();

// CSV parser sederhana yang mendukung koma di dalam kutip.
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());

      if (row.some((x) => x.length > 0)) rows.push(row);

      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((x) => x.length > 0)) rows.push(row);

  return rows;
}

export default function TambahKelasScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const namaMataPraktikum = String(params.nama ?? "");
  const mataPraktikumId = String(params.id ?? "");

  const [namaKelas, setNamaKelas] = useState("");
  const [gracePeriod, setGracePeriod] = useState("10");

  const [csvText, setCsvText] = useState("");
  const [csvFileName, setCsvFileName] = useState("");
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [previewShown, setPreviewShown] = useState(false);

  const [saving, setSaving] = useState(false);
  const [labs, setLabs] = useState<Laboratorium[]>([]);
  const [loadingLabs, setLoadingLabs] = useState(true);

  // Listener laboratorium
  useEffect(() => {
    const unsubscribe = listenSemuaLaboratorium(
      (data) => {
        setLabs(data);
        setLoadingLabs(false);
      },
      (error) => {
        console.error("Gagal mengambil laboratorium", error);
        setLoadingLabs(false);
        Alert.alert(
          "Gagal",
          "Data laboratorium tidak dapat dimuat."
        );
      }
    );

    return unsubscribe;
  }, []);

  // Mapping kode laboratorium
  const labByCode = useMemo(() => {
    const map = new Map<string, Laboratorium>();

    labs.forEach((lab) => {
      map.set(normalisasi(lab.kode), lab);
    });

    return map;
  }, [labs]);

  // Validasi satu baris
  const validateRow = (row: PreviewRow, all: PreviewRow[]) => {
    const errors: string[] = [];

    if (!row.kode.trim()) {
      errors.push("Kode kelas kosong");
    }

    if (!row.nama.trim()) {
      errors.push("Nama kelas kosong");
    }

    if (
      !row.gracePeriodText.trim() ||
      !Number.isInteger(Number(row.gracePeriodText)) ||
      Number(row.gracePeriodText) < 0
    ) {
      errors.push("Grace Period harus bilangan bulat ≥ 0");
    }

    if (!row.hari.trim()) {
      errors.push("Hari belum diisi");
    }

    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.jamMulai) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.jamSelesai) ||
      row.jamMulai >= row.jamSelesai
    ) {
      errors.push(
        "Jam tidak valid (gunakan HH:MM dan jam mulai < selesai)"
      );
    }

    if (!row.laboratoriumKode.trim()) {
      errors.push("Kode lab kosong");
    } else if (!labByCode.has(normalisasi(row.laboratoriumKode))) {
      errors.push(`Lab ${row.laboratoriumKode} tidak ditemukan di Firestore`);
    }

    const count = all.filter(
      (r) =>
        normalisasi(r.kode) === normalisasi(row.kode) &&
        r.kode.trim()
    ).length;

    if (count > 1) {
      errors.push("Kode kelas duplikat di file");
    }

    return errors;
  };

  // Single insert tetap dipertahankan
  const handleSingleSubmit = async () => {
    const nama = namaKelas.trim();
    const grace = Number(gracePeriod);

    if (!nama) {
      return Alert.alert("Input belum lengkap", "Nama kelas harus diisi.");
    }

    if (!mataPraktikumId) {
      return Alert.alert("Error", "ID mata praktikum tidak ditemukan.");
    }

    if (
      !gracePeriod.trim() ||
      !Number.isInteger(grace) ||
      grace < 0
    ) {
      return Alert.alert(
        "Input tidak valid",
        "Grace Period harus berupa angka bulat dan tidak boleh negatif."
      );
    }

    setSaving(true);

    try {
      await tambahKelasPraktikum({
        nama,
        kode: nama,
        mataPraktikumId,
        gracePeriod: grace,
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

  // Memilih CSV dari perangkat
  const pickCSV = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "application/vnd.ms-excel", "text/plain"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const file = result.assets[0];
      const text = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.UTF8 });
      // Hilangkan BOM UTF-8 yang sering ditambahkan Excel agar header kolom terbaca.
      const cleanText = text.replace(/^\uFEFF/, "");
      setCsvText(cleanText);
      setCsvFileName(file.name);
      setPreview([]);
      setPreviewShown(false);
      Alert.alert("CSV dimuat", `File ${file.name} berhasil dibaca. Tekan Tampilkan Preview CSV untuk memeriksa dan mengedit setiap baris.`);
    } catch (error: any) {
      Alert.alert("Gagal membaca CSV", error?.message ?? "File tidak dapat dibaca.");
    }
  };

  // Membaca CSV dan menghasilkan preview
  const generatePreview = () => {
    if (loadingLabs) {
      return Alert.alert("Memuat laboratorium", "Tunggu sampai daftar laboratorium dari Firestore selesai dimuat.");
    }

    if (!labs.length) {
      return Alert.alert("Laboratorium kosong", "Tidak ada data laboratorium yang berhasil dimuat dari Firestore.");
    }

    if (!csvText.trim()) {
      return Alert.alert("Data kosong", "Pilih file CSV terlebih dahulu.");
    }

    const parsed = parseCSV(csvText.replace(/^\uFEFF/, ""));

    if (parsed.length < 2) {
      return Alert.alert(
        "Format CSV",
        "CSV harus memiliki header dan setidaknya satu baris data."
      );
    }

    const headers = parsed[0].map(normalisasiHeader);

    const required = [
      "kode_kelas",
      "nama_kelas",
      "grace_period",
      "hari",
      "jam_mulai",
      "jam_selesai",
      "laboratorium_kode",
    ];

    const missing = required.filter((h) => !headers.includes(h));

    if (missing.length) {
      return Alert.alert(
        "Header tidak sesuai",
        `Kolom yang belum ada: ${missing.join(", ")}`
      );
    }

    const index = (h: string) => headers.indexOf(h);

    const rows: PreviewRow[] = parsed.slice(1).map((r, i) => ({
      id: i + 1,
      kode: r[index("kode_kelas")] ?? "",
      nama: r[index("nama_kelas")] ?? "",
      gracePeriodText: r[index("grace_period")] ?? "",
      hari: r[index("hari")] ?? "",
      jamMulai: r[index("jam_mulai")] ?? "",
      jamSelesai: r[index("jam_selesai")] ?? "",
      laboratoriumKode: r[index("laboratorium_kode")] ?? "",
      diterima: true,
    }));

    setPreview(rows);
    setPreviewShown(true);
    // Beri tahu pengguna jumlah baris yang berhasil dibaca.
    Alert.alert("Preview berhasil dibuat", `${rows.length} baris ditemukan. Kamu bisa mengedit tiap baris, memilih baris yang akan disimpan, lalu tekan tombol Simpan di bagian bawah.`);
  };

  // Mengubah data pada preview
  const updateRow = (
    id: number,
    key: keyof PreviewRow,
    value: string | boolean
  ) => {
    setPreview((current) =>
      current.map((r) =>
        r.id === id ? { ...r, [key]: value } : r
      )
    );
  };

  // Baris yang diterima dan valid
  const validRows = preview.filter(
    (r) => r.diterima && validateRow(r, preview).length === 0
  );

  // Baris diterima tetapi belum valid
  const invalidAccepted = preview.filter(
    (r) => r.diterima && validateRow(r, preview).length > 0
  );

  // Bulk insert ke Firebase
  const handleBulkSubmit = async () => {
    if (!mataPraktikumId) {
      return Alert.alert("Error", "ID mata praktikum tidak ditemukan.");
    }

    if (loadingLabs) {
      return Alert.alert("Memuat laboratorium", "Tunggu sampai daftar laboratorium dari Firestore selesai dimuat.");
    }

    if (!validRows.length) {
      return Alert.alert(
        "Tidak ada data valid",
        "Pilih baris yang diterima dan pastikan data valid."
      );
    }

    if (invalidAccepted.length) {
      return Alert.alert(
        "Data perlu diperbaiki",
        `Ada ${invalidAccepted.length} baris yang dipilih tetapi masih invalid. Perbaiki atau reject baris tersebut terlebih dahulu.`
      );
    }

    const prepared: BulkKelasJadwalRow[] = validRows.map((r) => {
      const lab = labByCode.get(normalisasi(r.laboratoriumKode))!;

      return {
        kode: r.kode.trim(),
        nama: r.nama.trim(),
        gracePeriod: Number(r.gracePeriodText),
        hari: r.hari.trim(),
        jamMulai: r.jamMulai.trim(),
        jamSelesai: r.jamSelesai.trim(),
        laboratoriumKode: lab.kode,
        laboratoriumId: lab.id,
        laboratoriumNama: lab.nama,
      };
    });

    setSaving(true);

    try {
      const result = await bulkTambahKelasDenganJadwal(
        mataPraktikumId,
        prepared
      );

      const detail = result.detail
        .map((d) => `Baris ${d.baris} (${d.data}): ${d.pesan}`)
        .join("\n");

      Alert.alert(
        "Hasil Bulk Insert",
        `Berhasil: ${result.berhasil}\nGagal: ${result.gagal}${
          detail ? `\n\n${detail}` : ""
        }`,
        [
          {
            text: "OK",
            onPress: () => {
              if (result.berhasil > 0) {
                // Kembali ke daftar kelas; halaman sebelumnya akan refresh saat fokus.
                router.back();
              }
            },
          },
        ]
      );
    } catch (error: any) {
      Alert.alert(
        "Gagal",
        error?.message ?? "Bulk insert gagal."
      );
    } finally {
      setSaving(false);
    }
  };
    // Input field untuk mengedit baris preview
  const field = (
    label: string,
    key: keyof PreviewRow,
    row: PreviewRow,
    placeholder?: string,
    numeric?: boolean
  ) => (
    <View
      style={styles.previewField}
      key={`${row.id}-${String(key)}`}
    >
      <Text style={styles.smallLabel}>{label}</Text>

      <TextInput
        style={styles.rowInput}
        value={String(row[key] ?? "")}
        onChangeText={(v) => updateRow(row.id, key, v)}
        placeholder={placeholder}
        placeholderTextColor="#887FA5"
        keyboardType={numeric ? "numeric" : "default"}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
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
            Tambah Kelas Praktikum
          </Text>
          <Text style={styles.headerSubtitle}>
            Tambahkan kelas ke mata praktikum
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Mata praktikum */}
        <View style={styles.courseCard}>
          <View style={styles.courseIcon}>
            <Ionicons
              name="book-outline"
              size={23}
              color="#BDA7FF"
            />
          </View>

          <View style={styles.courseInfo}>
            <Text style={styles.label}>
              MATA PRAKTIKUM
            </Text>
            <Text style={styles.courseName}>
              {namaMataPraktikum || "Mata Praktikum"}
            </Text>
          </View>
        </View>

        {/* FORM TAMBAH KELAS + OPSI CSV */}
        <View style={styles.formCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons name="school-outline" size={21} color="#BDA7FF" />
            </View>
            <View>
              <Text style={styles.sectionTitle}>Tambah Kelas Praktikum</Text>
              <Text style={styles.sectionSubtitle}>
                Isi form untuk satu kelas atau pilih CSV untuk beberapa kelas
              </Text>
            </View>
          </View>

          <Text style={styles.fieldLabel}>Nama / Kode Kelas</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="people-outline" size={19} color="#AFA4CC" />
            <TextInput
              style={styles.input}
              placeholder="Contoh: PBO-A1"
              placeholderTextColor="#8F83AD"
              value={namaKelas}
              onChangeText={setNamaKelas}
            />
          </View>

          <Text style={styles.fieldLabel}>Grace Period (Menit)</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="time-outline" size={19} color="#AFA4CC" />
            <TextInput
              style={styles.input}
              placeholder="10"
              placeholderTextColor="#8F83AD"
              value={gracePeriod}
              onChangeText={(t) => /^\d*$/.test(t) && setGracePeriod(t)}
              keyboardType="numeric"
            />
          </View>

          <Text style={styles.gracePeriodHint}>
            Batas toleransi keterlambatan praktikan dalam menit.
          </Text>

          <TouchableOpacity
            style={[styles.primaryButton, saving && styles.disabled]}
            onPress={handleSingleSubmit}
            disabled={saving}
          >
            <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>
              {saving ? "Menyimpan..." : "Tambah Satu Kelas"}
            </Text>
          </TouchableOpacity>

          <View style={styles.csvSeparator}>
            <View style={styles.csvSeparatorLine} />
            <Text style={styles.csvSeparatorText}>ATAU TAMBAH BANYAK KELAS</Text>
            <View style={styles.csvSeparatorLine} />
          </View>

          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={20} color="#BDA7FF" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoText}>
                Header CSV: kode_kelas, nama_kelas, grace_period, hari,
                jam_mulai, jam_selesai, laboratorium_kode.
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, saving && styles.disabled]}
            onPress={pickCSV}
            disabled={saving}
          >
            <Ionicons name="document-attach-outline" size={20} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>Pilih File CSV dari Perangkat</Text>
          </TouchableOpacity>

          {!!csvFileName && (
            <Text style={styles.csvFileName}>File dipilih: {csvFileName}</Text>
          )}

          <View style={styles.labInfo}>
            <Ionicons name="flask-outline" size={18} color="#BDA7FF" />
            <Text style={styles.infoText}>
              {loadingLabs
                ? "Memuat laboratorium..."
                : `${labs.length} laboratorium tersedia: ${labs.map((l) => l.kode).join(", ") || "tidak ada"}`}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.secondaryButton, (!csvText.trim() || saving) && styles.disabled]}
            onPress={generatePreview}
            disabled={!csvText.trim() || saving}
          >
            <Ionicons name="eye-outline" size={20} color="#BDA7FF" />
            <Text style={styles.secondaryButtonText}>Tampilkan Preview CSV</Text>
          </TouchableOpacity>
        </View>

        {/* PREVIEW */}
        {previewShown && (
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  Preview & Edit
                </Text>

                <Text style={styles.sectionSubtitle}>
                  {validRows.length} valid dipilih • {invalidAccepted.length} invalid dipilih
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Edit kolom langsung pada setiap baris. Setelah selesai, tekan Simpan ke Firestore di bawah.
                </Text>
              </View>
            </View>

            {preview.map((row) => {
              const errors = validateRow(row, preview);

              const lab = labByCode.get(
                normalisasi(row.laboratoriumKode)
              );

              return (
                <View
                  key={row.id}
                  style={[
                    styles.previewRowCard,
                    !row.diterima && styles.rejectedRow,
                  ]}
                >
                  <View style={styles.rowTop}>
                    <Text style={styles.rowTitle}>
                      Baris {row.id}
                    </Text>

                    <TouchableOpacity
                      style={[
                        styles.acceptButton,
                        !row.diterima && styles.rejectButton,
                      ]}
                      onPress={() =>
                        updateRow(
                          row.id,
                          "diterima",
                          !row.diterima
                        )
                      }
                    >
                      <Ionicons
                        name={
                          row.diterima
                            ? "checkmark"
                            : "close"
                        }
                        size={18}
                        color="#FFFFFF"
                      />

                      <Text style={styles.acceptText}>
                        {row.diterima
                          ? "Dipilih"
                          : "Ditolak"}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {field("Kode kelas", "kode", row, "ML-A1")}
                  {field("Nama kelas", "nama", row, "Nama kelas")}
                  {field("Grace period", "gracePeriodText", row, "10", true)}
                  {field("Hari", "hari", row, "Senin")}
                  {field("Jam mulai", "jamMulai", row, "08:00")}
                  {field("Jam selesai", "jamSelesai", row, "10:00")}
                  {field("Kode lab", "laboratoriumKode", row, "LAB-001")}

                  <Text style={styles.labResolved}>
                    {lab
                      ? `✓ ${lab.nama} (${lab.kode})`
                      : "Lab belum terpetakan"}
                  </Text>

                  {errors.length > 0 && (
                    <View style={styles.errorBox}>
                      {errors.map((e, i) => (
                        <Text
                          key={i}
                          style={styles.errorText}
                        >
                          • {e}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}

            {/* Simpan */}
            <TouchableOpacity
              style={[
                styles.primaryButton,
                saving && styles.disabled,
              ]}
              onPress={handleBulkSubmit}
              disabled={saving}
            >
              <Ionicons
                name="cloud-upload-outline"
                size={20}
                color="#FFFFFF"
              />

              <Text style={styles.primaryButtonText}>
                {saving
                  ? "Menyimpan..."
                  : `Simpan ${validRows.length} Baris Valid ke Firestore`}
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
    color: "#FFF",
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
    color: "#FFF",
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
    color: "#FFF",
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
    color: "#FFF",
  },

  gracePeriodHint: {
    fontSize: 12,
    color: "#AFA4CC",
    marginTop: -12,
    marginBottom: 18,
    lineHeight: 18,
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

  csvSeparator: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
    gap: 10,
  },
  csvSeparatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  csvSeparatorText: {
    color: "#AFA4CC",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  csvFileName: {
    color: "#D8C9F9",
    fontSize: 12,
    marginTop: 10,
    marginBottom: 4,
  },

  multilineInput: {
    minHeight: 170,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    padding: 14,
    fontSize: 13,
    color: "#FFF",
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
    color: "#FFF",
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
    marginBottom: 16,
  },

  previewRowCard: {
    padding: 13,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 14,
    backgroundColor: "#1E1B35",
  },

  rejectedRow: {
    opacity: 0.55,
  },

  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  rowTitle: {
    fontWeight: "700",
    color: "#FFF",
  },

  acceptButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#458D75",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },

  rejectButton: {
    backgroundColor: "#B65B70",
  },

  acceptText: {
    fontSize: 12,
    color: "#FFF",
    fontWeight: "600",
  },

  previewField: {
    marginBottom: 9,
  },

  smallLabel: {
    fontSize: 11,
    color: "#BDA7FF",
    fontWeight: "600",
    marginBottom: 5,
  },

  rowInput: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#292542",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: "#FFF",
    fontSize: 13,
  },

  labResolved: {
    color: "#BDA7FF",
    fontSize: 12,
    marginTop: 3,
  },

  errorBox: {
    backgroundColor: "rgba(182,91,112,0.15)",
    borderColor: "#B65B70",
    borderWidth: 1,
    borderRadius: 9,
    padding: 9,
    marginTop: 8,
  },

  errorText: {
    fontSize: 12,
    color: "#FFB8C7",
    lineHeight: 18,
  },

  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#7651C9",
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },

  secondaryButtonText: {
    color: "#BDA7FF",
    fontWeight: "600",
    fontSize: 13,
  },

  labInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },

  disabled: {
    opacity: 0.6,
  },
});