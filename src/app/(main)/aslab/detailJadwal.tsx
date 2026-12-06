import BackButton from "@/components/ui/backButton";
import { useAuth } from "@/context/AuthContext";
import type { Jadwal } from "@/services/sessionService";
import { firestore } from "@/config/firebase";
import {
  collection, doc, getDoc, getDocs,
} from "@react-native-firebase/firestore";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { PenempatanPraktikan, PenugasanAsprak } from "@/types/managementLab";
import { nonaktifkanPenempatanPraktikan, subscribePraktikanJadwal, tempatkanPraktikan, tempatkanPraktikanBulk } from "@/services/penempatanPraktikanService";
import { nonaktifkanPenugasanAsprak, subscribeAsprakJadwal, tugaskanAsprak, tugaskanAsprakBulk } from "@/services/penugasanAsprakService";

type UserRow = { uid: string; nim: string; nama: string; email: string; role: string };
type CsvRow = { nim: string; nama: string; email: string };
const norm = (v: unknown) => String(v ?? "").trim();

function parseCSV(text: string): CsvRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const parseLine = (line: string) => {
    const out: string[] = []; let value = ""; let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (quoted && line[i + 1] === '"') { value += '"'; i++; } else quoted = !quoted; }
      else if (ch === "," && !quoted) { out.push(value.trim()); value = ""; }
      else value += ch;
    }
    out.push(value.trim()); return out;
  };
  const headers = parseLine(lines[0]).map((h) => h.replace(/^\uFEFF/, "").toLowerCase());
  const nimIndex = headers.indexOf("nim"); const namaIndex = headers.indexOf("nama"); const emailIndex = headers.indexOf("email");
  if (nimIndex < 0) throw new Error("CSV wajib memiliki kolom nim.");
  return lines.slice(1).map((line) => {
    const cols = parseLine(line);
    return { nim: norm(cols[nimIndex]), nama: norm(namaIndex >= 0 ? cols[namaIndex] : ""), email: norm(emailIndex >= 0 ? cols[emailIndex] : "").toLowerCase() };
  }).filter((r) => r.nim);
}

export default function DetailJadwalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [jadwal, setJadwal] = useState<Jadwal | null>(null);
  const [praktikan, setPraktikan] = useState<PenempatanPraktikan[]>([]);
  const [asprak, setAsprak] = useState<PenugasanAsprak[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"praktikan" | "asprak">("praktikan");
  const [modal, setModal] = useState(false);
  const [nim, setNim] = useState("");
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [csvRows, setCsvRows] = useState<CsvRow[]>([]);
  const [csvName, setCsvName] = useState("");
  const [csvSaving, setCsvSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    getDoc(doc(firestore, "schedules", id)).then((snap) => {
      if (!alive) return;
      if (snap.exists()) setJadwal({ id: snap.id, ...snap.data() } as Jadwal);
      setLoading(false);
    }).catch((e) => { console.error(e); setLoading(false); Alert.alert("Gagal", "Jadwal tidak dapat dimuat."); });
    const stopPraktikan = subscribePraktikanJadwal(id, setPraktikan, (e) => console.warn(e));
    const stopAsprak = subscribeAsprakJadwal(id, setAsprak, (e) => console.warn(e));
    return () => { alive = false; stopPraktikan(); stopAsprak(); };
  }, [id]);

  const userByNim = async (nimValue: string): Promise<UserRow | null> => {
    const snap = await getDocs(collection(firestore, "users"));
    const found = snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserRow)).find((u) => norm(u.nim) === norm(nimValue));
    return found ?? null;
  };

  const simpanSingle = async () => {
    if (!jadwal || !profile?.uid || !nim.trim()) { Alert.alert("Periksa data", "NIM wajib diisi."); return; }
    setSaving(true);
    try {
      const user = await userByNim(nim);
      if (tab === "praktikan") {
        if (user && user.role !== "praktikan") throw new Error("NIM tersebut bukan akun Praktikan.");
        if (!user && !nama.trim()) throw new Error("Nama wajib diisi untuk praktikan yang belum memiliki akun.");
        await tempatkanPraktikan({ uid: user?.uid ?? null, nama: user?.nama ?? nama.trim(), nim: nim.trim(), email: user?.email ?? email.trim().toLowerCase(), mataPraktikumId: jadwal.mataPraktikumId, scheduleId: jadwal.id, aktif: true, ditambahkanOleh: profile.uid });
      } else {
        if (!user || user.role !== "asprak") throw new Error("Asprak harus sudah memiliki akun dengan NIM tersebut.");
        await tugaskanAsprak({ uid: user.uid, nim: user.nim, nama: user.nama, email: user.email, scheduleId: jadwal.id, aktif: true, ditugaskanOleh: profile.uid });
      }
      setModal(false); setNim(""); setNama(""); setEmail("");
      Alert.alert("Berhasil", tab === "praktikan" ? (user ? "Praktikan berhasil ditambahkan." : "Praktikan disimpan sebagai pending registrasi.") : "Asprak berhasil ditugaskan.");
    } catch (e: any) { Alert.alert("Gagal", e?.message ?? "Data gagal disimpan."); }
    finally { setSaving(false); }
  };

  const pilihCSV = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "application/vnd.ms-excel"], copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const content = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 });
      const rows = parseCSV(content);
      if (!rows.length) throw new Error("CSV tidak berisi baris data.");
      setCsvRows(rows); setCsvName(asset.name);
    } catch (e: any) { Alert.alert("CSV tidak valid", e?.message ?? "File tidak dapat dibaca."); }
  };

  const simpanCSV = async () => {
    if (!jadwal || !profile?.uid || !csvRows.length) return;
    setCsvSaving(true);
    try {
      const usersSnap = await getDocs(collection(firestore, "users"));
      const users = usersSnap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserRow));
      const byNim = new Map(users.map((u) => [norm(u.nim), u]));
      if (tab === "praktikan") {
        const rows = csvRows.map((r) => {
          const u = byNim.get(r.nim);
          if (u && u.role !== "praktikan") throw new Error(`NIM ${r.nim} bukan akun Praktikan.`);
          if (!u && !r.nama) throw new Error(`Nama wajib diisi untuk NIM ${r.nim} yang belum memiliki akun.`);
          return { uid: u?.uid ?? null, nama: u?.nama ?? r.nama, nim: r.nim, email: u?.email ?? r.email, mataPraktikumId: jadwal.mataPraktikumId, scheduleId: jadwal.id, aktif: true, ditambahkanOleh: profile.uid };
        });
        const result = await tempatkanPraktikanBulk(rows);
        Alert.alert("Import selesai", `Berhasil: ${result.berhasil}\nDuplikat: ${result.duplikat}\nGagal: ${result.gagal}${result.errors.length ? `\n\n${result.errors.slice(0, 5).join("\n")}` : ""}`);
      } else {
        const rows = csvRows.map((r) => {
          const u = byNim.get(r.nim);
          if (!u || u.role !== "asprak") throw new Error(`Asprak dengan NIM ${r.nim} tidak ditemukan atau belum memiliki akun.`);
          return { uid: u.uid, nim: u.nim, nama: u.nama, email: u.email, scheduleId: jadwal.id, aktif: true, ditugaskanOleh: profile.uid };
        });
        const result = await tugaskanAsprakBulk(rows);
        Alert.alert("Import selesai", `Berhasil: ${result.berhasil}\nDuplikat: ${result.duplikat}\nGagal: ${result.gagal}${result.errors.length ? `\n\n${result.errors.slice(0, 5).join("\n")}` : ""}`);
      }
      setCsvRows([]); setCsvName("");
    } catch (e: any) { Alert.alert("Import gagal", e?.message ?? "CSV gagal diproses."); }
    finally { setCsvSaving(false); }
  };

  const hapusItem = (kind: "praktikan" | "asprak", item: PenempatanPraktikan | PenugasanAsprak) => {
    Alert.alert("Hapus dari jadwal?", `Hapus ${item.nama} dari ${jadwal?.mataPraktikum ?? "jadwal ini"} kelas ${jadwal?.kelas ?? ""}?`, [
      { text: "Batal", style: "cancel" },
      { text: "Hapus", style: "destructive", onPress: async () => {
        try { if (kind === "praktikan") await nonaktifkanPenempatanPraktikan(item.id); else await nonaktifkanPenugasanAsprak(item.id); }
        catch (e: any) { Alert.alert("Gagal", e?.message ?? "Tidak dapat menghapus data."); }
      } },
    ]);
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color="#B99AFF" /></View>;
  if (!jadwal) return <View style={styles.center}><Text style={styles.text}>Jadwal tidak ditemukan.</Text></View>;

  const daftar = tab === "praktikan" ? praktikan : asprak;
  return <View style={styles.container}>
    <ScrollView contentContainerStyle={styles.content}>
      <BackButton />
      <Text style={styles.title}>{jadwal.mataPraktikum} · Kelas {jadwal.kelas}</Text>
      <Text style={styles.subtitle}>{jadwal.mataPraktikum} · Kelas {jadwal.kelas}</Text>
      <View style={styles.infoCard}>
        <Text style={styles.infoText}>{jadwal.hari} · {jadwal.waktuMulai}–{jadwal.waktuSelesai}</Text>
        <Text style={styles.infoText}>Grace period: {jadwal.gracePeriodMinutes ?? 10} menit</Text>
      </View>
      <View style={styles.tabs}>
        <TouchableOpacity onPress={() => { setTab("praktikan"); setCsvRows([]); }} style={[styles.tab, tab === "praktikan" && styles.tabActive]}><Text style={styles.tabText}>Praktikan ({praktikan.length})</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => { setTab("asprak"); setCsvRows([]); }} style={[styles.tab, tab === "asprak" && styles.tabActive]}><Text style={styles.tabText}>Asprak ({asprak.length})</Text></TouchableOpacity>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.primaryButton} onPress={() => setModal(true)}><Ionicons name="person-add-outline" size={18} color="#fff"/><Text style={styles.buttonText}>Tambah</Text></TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={pilihCSV}><Ionicons name="document-attach-outline" size={18} color="#fff"/><Text style={styles.buttonText}>Import CSV</Text></TouchableOpacity>
      </View>
      {csvRows.length > 0 && <View style={styles.csvCard}>
        <Text style={styles.itemName}>Preview: {csvName}</Text>
        <Text style={styles.muted}>{csvRows.length} baris akan diproses ke {jadwal.mataPraktikum} kelas {jadwal.kelas}.</Text>
        {csvRows.slice(0, 5).map((r, i) => <Text key={`${r.nim}-${i}`} style={styles.muted}>{r.nim} · {r.nama || "Nama dari akun"}</Text>)}
        {csvRows.length > 5 && <Text style={styles.muted}>dan {csvRows.length - 5} baris lainnya...</Text>}
        <View style={styles.actions}><TouchableOpacity style={styles.primaryButton} disabled={csvSaving} onPress={simpanCSV}><Text style={styles.buttonText}>{csvSaving ? "Menyimpan..." : "Simpan ke Jadwal"}</Text></TouchableOpacity><TouchableOpacity style={styles.secondaryButton} onPress={() => { setCsvRows([]); setCsvName(""); }}><Text style={styles.buttonText}>Batal</Text></TouchableOpacity></View>
      </View>}
      {daftar.length === 0 ? <View style={styles.empty}><MaterialCommunityIcons name="account-multiple-outline" size={34} color="#A99BCB"/><Text style={styles.muted}>Belum ada {tab} yang terdaftar.</Text></View> : daftar.map((item) => <View key={item.id} style={styles.personCard}>
        <View style={{ flex: 1 }}><Text style={styles.itemName}>{item.nama}</Text><Text style={styles.muted}>NIM: {"nim" in item ? item.nim : "-"}</Text>{tab === "praktikan" && <Text style={styles.status}>{(item as PenempatanPraktikan).status === "pending" ? "Menunggu registrasi" : "Akun terhubung"}</Text>}</View>
        <TouchableOpacity onPress={() => hapusItem(tab, item)}><Ionicons name="trash-outline" size={20} color="#F18A8A"/></TouchableOpacity>
      </View>)}
    </ScrollView>
    <Modal visible={modal} transparent animationType="slide" onRequestClose={() => setModal(false)}>
      <View style={styles.modalBackdrop}><View style={styles.modalCard}>
        <Text style={styles.modalTitle}>Tambah {tab === "praktikan" ? "Praktikan" : "Asprak"}</Text>
        <TextInput style={styles.input} placeholder="NIM" placeholderTextColor="#AAA" value={nim} onChangeText={setNim} keyboardType="numeric" />
        {tab === "praktikan" && <><TextInput style={styles.input} placeholder="Nama (wajib jika belum punya akun)" placeholderTextColor="#AAA" value={nama} onChangeText={setNama}/><TextInput style={styles.input} placeholder="Email (opsional, untuk pencocokan akun)" placeholderTextColor="#AAA" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"/></>}
        <Text style={styles.muted}>{tab === "praktikan" ? "Jika NIM belum memiliki akun, enrollment disimpan sebagai pending." : "Asprak harus sudah memiliki akun LabTrack."}</Text>
        <View style={styles.actions}><TouchableOpacity disabled={saving} style={styles.primaryButton} onPress={simpanSingle}><Text style={styles.buttonText}>{saving ? "Menyimpan..." : "Simpan"}</Text></TouchableOpacity><TouchableOpacity style={styles.secondaryButton} onPress={() => setModal(false)}><Text style={styles.buttonText}>Batal</Text></TouchableOpacity></View>
      </View></View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1E1B35" }, content: { padding: 20, paddingTop: 52, paddingBottom: 40 }, center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#1E1B35" },
  title: { color: "#FFF", fontSize: 26, fontWeight: "800", marginTop: 16 }, subtitle: { color: "#BDB5D2", marginTop: 5, fontSize: 14 }, infoCard: { backgroundColor: "#302A4B", borderRadius: 14, padding: 15, marginTop: 18, gap: 7 }, infoText: { color: "#E7E0F5", fontSize: 13 }, tabs: { flexDirection: "row", backgroundColor: "#302A4B", borderRadius: 12, padding: 4, marginTop: 20 }, tab: { flex: 1, padding: 11, alignItems: "center", borderRadius: 9 }, tabActive: { backgroundColor: "#6544B5" }, tabText: { color: "#FFF", fontWeight: "700", fontSize: 12 }, actions: { flexDirection: "row", gap: 9, marginTop: 14, flexWrap: "wrap" }, primaryButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "#6544B5", borderRadius: 11, paddingVertical: 12, paddingHorizontal: 14 }, secondaryButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "#49415F", borderRadius: 11, paddingVertical: 12, paddingHorizontal: 14 }, buttonText: { color: "#FFF", fontWeight: "700", fontSize: 12 }, personCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#302A4B", borderRadius: 13, padding: 14, marginTop: 10 }, itemName: { color: "#FFF", fontWeight: "700", fontSize: 14 }, muted: { color: "#B5ADC9", fontSize: 12, marginTop: 4 }, status: { color: "#D3B5FF", fontSize: 11, marginTop: 5 }, empty: { alignItems: "center", padding: 30, gap: 8 }, csvCard: { backgroundColor: "#302A4B", borderRadius: 14, padding: 14, marginTop: 14 }, modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "center", padding: 20 }, modalCard: { backgroundColor: "#302A4B", borderRadius: 18, padding: 20, gap: 10 }, modalTitle: { color: "#FFF", fontSize: 18, fontWeight: "800", marginBottom: 5 }, input: { backgroundColor: "#433B5D", borderRadius: 10, color: "#FFF", paddingHorizontal: 14, paddingVertical: 12 }, text: { color: "#FFF" },
});
