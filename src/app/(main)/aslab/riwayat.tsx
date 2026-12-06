import BackButton from "@/components/ui/backButton";
import { firestore } from "@/config/firebase";
import { useSesi } from "@/context/SesiContext";
import { listenSemuaLaboratorium, type Laboratorium } from "@/services/laboratoriumService";
import { formatTanggal, type Sesi } from "@/services/sessionService";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { collection, onSnapshot } from "@react-native-firebase/firestore";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

type Periode = "semua" | "hari" | "minggu" | "bulan";
const toDate = (v: unknown): Date | null => v && typeof (v as { toDate?: unknown }).toDate === "function" ? (v as { toDate: () => Date }).toDate() : null;
const jam = (d: Date | null) => d ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "-";
function isInPeriod(iso: string, p: Periode, now: Date) {
  if (p === "semua") return true;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return false;
  const date = new Date(y, m - 1, d);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (p === "hari") return date.getTime() === start.getTime();
  if (p === "minggu") { start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); const end = new Date(start); end.setDate(end.getDate() + 7); return date >= start && date < end; }
  return date >= new Date(now.getFullYear(), now.getMonth(), 1) && date < new Date(now.getFullYear(), now.getMonth() + 1, 1);
}

export default function AslabRiwayatScreen() {
  const { daftarSesi, loading, error } = useSesi();
  const [laboratorium, setLaboratorium] = useState<Laboratorium[]>([]);
  const [periode, setPeriode] = useState<Periode>("semua");
  const [cari, setCari] = useState("");
  const [jumlahPresensi, setJumlahPresensi] = useState<Record<string, number>>({});
  const [sekarang] = useState(() => new Date());

  useEffect(() => listenSemuaLaboratorium(setLaboratorium, (e) => console.warn("Gagal memuat lab", e)), []);
  useEffect(() => onSnapshot(collection(firestore, "attendance"), (snap) => {
    const counts: Record<string, number> = {};
    snap.docs.forEach((d) => { const sid = String(d.data().sessionId ?? ""); if (sid) counts[sid] = (counts[sid] ?? 0) + 1; });
    setJumlahPresensi(counts);
  }, (e) => console.warn("Gagal memuat jumlah presensi", e)), []);

  const daftarRiwayat = useMemo(() => daftarSesi
    .filter((s) => s.statusDb === "closed" || (s.tanggal && s.tanggal < `${sekarang.getFullYear()}-${String(sekarang.getMonth()+1).padStart(2,"0")}-${String(sekarang.getDate()).padStart(2,"0")}`))
    .filter((s) => isInPeriod(s.tanggal, periode, sekarang))
    .filter((s) => {
      const q = cari.trim().toLowerCase(); if (!q) return true;
      const lab = laboratorium.find((l) => l.id === s.labId);
      return [s.mataPraktikum, s.kelas, s.hari, lab?.nama].some((v) => String(v ?? "").toLowerCase().includes(q));
    })
    .sort((a, b) => `${b.tanggal} ${b.waktuMulai}`.localeCompare(`${a.tanggal} ${a.waktuMulai}`)), [daftarSesi, laboratorium, periode, cari, sekarang]);

  return <View style={styles.container}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={["#7928CA", "#512DA8", "#29215C"]} style={styles.header}>
        <BackButton /><Text style={styles.title}>Riwayat Aktivitas</Text><Text style={styles.subtitle}>Catatan sesi praktikum dan penggunaan laboratorium</Text>
      </LinearGradient>
      <View style={styles.body}>
        <View style={styles.searchBox}><MaterialCommunityIcons name="magnify" size={19} color="#A9A2C7" /><TextInput value={cari} onChangeText={setCari} placeholder="Cari mata praktikum, kelas, atau lab..." placeholderTextColor="#89839F" style={styles.searchInput} /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {(["semua", "hari", "minggu", "bulan"] as Periode[]).map((p) => <TouchableOpacity key={p} onPress={() => setPeriode(p)} style={[styles.chip, periode === p && styles.chipActive]}><Text style={[styles.chipText, periode === p && styles.chipTextActive]}>{p === "semua" ? "Semua" : p === "hari" ? "Hari ini" : p === "minggu" ? "Minggu ini" : "Bulan ini"}</Text></TouchableOpacity>)}
        </ScrollView>
        <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Riwayat Kegiatan</Text><Text style={styles.count}>{daftarRiwayat.length} sesi</Text></View>
        {loading ? <View style={styles.empty}><ActivityIndicator color="#B99AFF" /><Text style={styles.muted}>Memuat riwayat...</Text></View>
          : error ? <View style={styles.empty}><Text style={styles.emptyTitle}>Gagal memuat riwayat</Text><Text style={styles.muted}>{error}</Text></View>
          : daftarRiwayat.length ? daftarRiwayat.map((s: Sesi) => {
            const lab = laboratorium.find((l) => l.id === s.labId);
            return <View key={s.id} style={styles.historyCard}>
              <View style={styles.cardTop}><View style={styles.iconBox}><MaterialCommunityIcons name="history" size={21} color="#B99AFF" /></View><View style={styles.titleBox}><Text style={styles.subject}>{s.mataPraktikum || "Praktikum"}</Text><Text style={styles.meta}>Kelas {s.kelas || "-"} · {lab?.nama ?? "Laboratorium tidak diketahui"}</Text></View><View style={styles.doneBadge}><Text style={styles.doneText}>Selesai</Text></View></View>
              <View style={styles.divider} />
              <View style={styles.detailRow}><View style={styles.detailItem}><Text style={styles.label}>TANGGAL</Text><Text style={styles.value}>{s.hari}, {formatTanggal(s.tanggal)}</Text></View><View style={styles.detailItem}><Text style={styles.label}>JADWAL</Text><Text style={styles.value}>{s.waktuMulai}–{s.waktuSelesai}</Text></View></View>
              <View style={styles.detailRow}><View style={styles.detailItem}><Text style={styles.label}>DIBUKA</Text><Text style={styles.value}>{jam(s.openedAt)}</Text></View><View style={styles.detailItem}><Text style={styles.label}>DITUTUP</Text><Text style={styles.value}>{jam(s.closedAt)}</Text></View><View style={styles.detailItem}><Text style={styles.label}>PRESENSI</Text><Text style={styles.value}>{jumlahPresensi[s.id] ?? 0} catatan</Text></View></View>
            </View>;
          }) : <View style={styles.empty}><Text style={styles.emptyTitle}>Belum ada riwayat</Text><Text style={styles.muted}>Sesi yang sudah selesai akan muncul di halaman ini.</Text></View>}
      </View>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1E1B35" }, content: { paddingBottom: 40 }, header: { paddingTop: 35, paddingBottom: 28, paddingHorizontal: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }, title: { color: "#FFF", fontSize: 24, fontWeight: "800", marginTop: 14 }, subtitle: { color: "#E2D9F5", fontSize: 12, marginTop: 6, lineHeight: 18 }, body: { paddingHorizontal: 20, paddingTop: 20 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: "#302A4D", borderWidth: 1, borderColor: "#45405D", borderRadius: 13, paddingHorizontal: 13, marginBottom: 12 }, searchInput: { flex: 1, color: "#FFF", fontSize: 12, paddingVertical: 12 }, filters: { gap: 8, paddingBottom: 17 }, chip: { backgroundColor: "#302A4D", borderWidth: 1, borderColor: "#45405D", borderRadius: 11, paddingHorizontal: 13, paddingVertical: 9 }, chipActive: { backgroundColor: "#49358B", borderColor: "#7651C9" }, chipText: { color: "#B8B1D0", fontSize: 11, fontWeight: "600" }, chipTextActive: { color: "#FFF" }, sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }, sectionTitle: { color: "#FFF", fontSize: 17, fontWeight: "700" }, count: { color: "#A9A2C7", fontSize: 11 },
  historyCard: { backgroundColor: "#302A4D", borderWidth: 1, borderColor: "#45405D", borderRadius: 17, padding: 15, marginBottom: 12 }, cardTop: { flexDirection: "row", alignItems: "center", gap: 10 }, iconBox: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#45366B", alignItems: "center", justifyContent: "center" }, titleBox: { flex: 1 }, subject: { color: "#FFF", fontSize: 13, fontWeight: "700" }, meta: { color: "#A9A2C7", fontSize: 10, marginTop: 4 }, doneBadge: { backgroundColor: "#164E48", borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 }, doneText: { color: "#69D9A3", fontSize: 10, fontWeight: "800" }, divider: { height: 1, backgroundColor: "#51456E", marginVertical: 13 }, detailRow: { flexDirection: "row", gap: 8, marginBottom: 8 }, detailItem: { flex: 1, backgroundColor: "#25213D", borderRadius: 10, padding: 9 }, label: { color: "#88819F", fontSize: 8, fontWeight: "800", letterSpacing: 0.7, marginBottom: 5 }, value: { color: "#FFF", fontSize: 10, fontWeight: "600" }, empty: { backgroundColor: "#302A4D", borderRadius: 16, borderWidth: 1, borderColor: "#45405D", padding: 24, alignItems: "center", gap: 10 }, emptyTitle: { color: "#FFF", fontSize: 14, fontWeight: "700" }, muted: { color: "#A9A2C7", fontSize: 11, textAlign: "center", lineHeight: 17 },
});
