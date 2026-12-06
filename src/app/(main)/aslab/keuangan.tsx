import BackButton from "@/components/ui/backButton";
import { firestore } from "@/config/firebase";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { collection, onSnapshot } from "@react-native-firebase/firestore";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type StatusTagihan = "pending" | "success" | "failed";
type Periode = "semua" | "hari" | "minggu" | "bulan";
type Tagihan = {
  id: string;
  uid: string;
  sesiId: string;
  presensiId: string;
  jenis: string;
  nominal: number;
  status: StatusTagihan;
  midtransOrderId?: string | null;
  midtransTransactionId?: string | null;
  paymentUrl?: string | null;
  tanggalTagihan?: { toDate?: () => Date } | null;
  waktuPembayaran?: { toDate?: () => Date } | null;
  nama?: string;
  namaPraktikan?: string;
};

const toDate = (v: unknown): Date | null =>
  v && typeof (v as { toDate?: unknown }).toDate === "function"
    ? (v as { toDate: () => Date }).toDate()
    : null;
const rupiah = (n: number) => `Rp ${Math.round(n || 0).toLocaleString("id-ID")}`;
const tanggal = (d: Date | null) => d ? d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Tanggal tidak tersedia";

function dalamPeriode(item: Tagihan, periode: Periode, now: Date) {
  if (periode === "semua") return true;
  const d = toDate(item.waktuPembayaran) ?? toDate(item.tanggalTagihan);
  if (!d) return false;
  const awalHari = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (periode === "hari") return d >= awalHari && d < new Date(awalHari.getFullYear(), awalHari.getMonth(), awalHari.getDate() + 1);
  if (periode === "minggu") {
    const monday = new Date(awalHari);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const next = new Date(monday); next.setDate(next.getDate() + 7);
    return d >= monday && d < next;
  }
  return d >= new Date(now.getFullYear(), now.getMonth(), 1) && d < new Date(now.getFullYear(), now.getMonth() + 1, 1);
}

const statusLabel = (s: string) => s === "success" ? "Berhasil" : s === "pending" ? "Pending" : "Gagal";
const statusColor = (s: string) => s === "success" ? "#69D9A3" : s === "pending" ? "#E6BC70" : "#F28B9B";

export default function AslabKeuanganScreen() {
  const [tagihan, setTagihan] = useState<Tagihan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusAktif, setStatusAktif] = useState<"semua" | StatusTagihan>("semua");
  const [periode, setPeriode] = useState<Periode>("semua");
  const [sekarang] = useState(() => new Date());

  useEffect(() => onSnapshot(
    collection(firestore, "tagihan"),
    (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tagihan));
      data.sort((a, b) => (toDate(b.waktuPembayaran)?.getTime() ?? toDate(b.tanggalTagihan)?.getTime() ?? 0) - (toDate(a.waktuPembayaran)?.getTime() ?? toDate(a.tanggalTagihan)?.getTime() ?? 0));
      setTagihan(data);
      setLoading(false);
      setError(null);
    },
    (e) => { console.warn("Gagal memuat tagihan:", e); setError("Data keuangan tidak dapat dimuat. Periksa koneksi dan Firestore Rules."); setLoading(false); },
  ), []);

  const tagihanPeriode = useMemo(() => tagihan.filter((x) => dalamPeriode(x, periode, sekarang)), [tagihan, periode, sekarang]);
  const berhasil = tagihanPeriode.filter((x) => x.status === "success");
  const pending = tagihanPeriode.filter((x) => x.status === "pending");
  const gagal = tagihanPeriode.filter((x) => x.status === "failed");
  const nominalMasuk = berhasil.reduce((sum, x) => sum + Number(x.nominal || 0), 0);
  const daftarTampil = tagihanPeriode.filter((x) => statusAktif === "semua" || x.status === statusAktif);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#7928CA", "#512DA8", "#29215C"]} style={styles.header}>
          <BackButton />
          <Text style={styles.title}>Keuangan</Text>
          <Text style={styles.subtitle}>Ringkasan dan riwayat pembayaran denda praktikum</Text>
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.periodRow}>
            {(["semua", "hari", "minggu", "bulan"] as Periode[]).map((p) => (
              <TouchableOpacity key={p} onPress={() => setPeriode(p)} style={[styles.chip, periode === p && styles.chipActive]}>
                <Text style={[styles.chipText, periode === p && styles.chipTextActive]}>{p === "semua" ? "Semua" : p === "hari" ? "Hari ini" : p === "minggu" ? "Minggu ini" : "Bulan ini"}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.cardTitle}>Total Pembayaran Berhasil</Text>
            <Text style={styles.totalValue}>{loading ? "…" : rupiah(nominalMasuk)}</Text>
            <Text style={styles.cardHint}>{berhasil.length} transaksi berhasil pada periode ini</Text>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}><Text style={styles.summaryNumber}>{pending.length}</Text><Text style={styles.summaryLabel}>Pending</Text></View>
              <View style={styles.summaryItem}><Text style={styles.summaryNumber}>{gagal.length}</Text><Text style={styles.summaryLabel}>Gagal</Text></View>
              <View style={styles.summaryItem}><Text style={styles.summaryNumber}>{tagihanPeriode.length}</Text><Text style={styles.summaryLabel}>Total Tagihan</Text></View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Riwayat Pembayaran</Text>
            <Text style={styles.countText}>{daftarTampil.length} transaksi</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(["semua", "success", "pending", "failed"] as const).map((s) => (
              <TouchableOpacity key={s} onPress={() => setStatusAktif(s)} style={[styles.chip, statusAktif === s && styles.chipActive]}>
                <Text style={[styles.chipText, statusAktif === s && styles.chipTextActive]}>{s === "semua" ? "Semua" : statusLabel(s)}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {loading ? <View style={styles.center}><ActivityIndicator color="#B99AFF" /><Text style={styles.muted}>Memuat riwayat pembayaran...</Text></View>
            : error ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Gagal memuat data</Text><Text style={styles.muted}>{error}</Text></View>
            : daftarTampil.length ? daftarTampil.map((item) => {
              const waktu = toDate(item.waktuPembayaran) ?? toDate(item.tanggalTagihan);
              return <View key={item.id} style={styles.paymentCard}>
                <View style={styles.paymentIcon}><MaterialCommunityIcons name="receipt-text-outline" size={21} color="#B99AFF" /></View>
                <View style={styles.paymentMain}>
                  <Text style={styles.paymentTitle}>{item.jenis || "Denda praktikum"}</Text>
                  <Text style={styles.meta}>{item.namaPraktikan || item.nama || (item.uid ? `Praktikan ${item.uid.slice(0, 8)}` : "Praktikan")}</Text>
                  <Text style={styles.meta}>{tanggal(waktu)}</Text>
                  {item.midtransOrderId ? <Text style={styles.meta}>Order: {item.midtransOrderId}</Text> : null}
                </View>
                <View style={styles.paymentRight}>
                  <Text style={styles.amount}>{rupiah(Number(item.nominal || 0))}</Text>
                  <Text style={[styles.status, { color: statusColor(item.status) }]}>{statusLabel(item.status)}</Text>
                </View>
              </View>;
            }) : <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Belum ada pembayaran</Text><Text style={styles.muted}>Tidak ada transaksi untuk filter yang dipilih.</Text></View>}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1E1B35" }, content: { paddingBottom: 40 },
  header: { paddingTop: 35, paddingBottom: 28, paddingHorizontal: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { color: "#FFF", fontSize: 24, fontWeight: "800", marginTop: 14 }, subtitle: { color: "#E2D9F5", fontSize: 12, marginTop: 6, lineHeight: 18 },
  body: { paddingHorizontal: 20, paddingTop: 20 }, periodRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: { backgroundColor: "#302A4D", borderWidth: 1, borderColor: "#45405D", borderRadius: 11, paddingHorizontal: 13, paddingVertical: 9 }, chipActive: { backgroundColor: "#49358B", borderColor: "#7651C9" }, chipText: { color: "#B8B1D0", fontSize: 11, fontWeight: "600" }, chipTextActive: { color: "#FFF" },
  summaryCard: { backgroundColor: "#302A4D", borderWidth: 1, borderColor: "#51456E", borderRadius: 20, padding: 19, marginBottom: 22 }, cardTitle: { color: "#C9C0E0", fontSize: 12, fontWeight: "600" }, totalValue: { color: "#FFF", fontSize: 27, fontWeight: "800", marginTop: 7 }, cardHint: { color: "#A9A2C7", fontSize: 11, marginTop: 4 }, divider: { height: 1, backgroundColor: "#51456E", marginVertical: 16 }, summaryRow: { flexDirection: "row", justifyContent: "space-between" }, summaryItem: { flex: 1 }, summaryNumber: { color: "#FFF", fontSize: 18, fontWeight: "800" }, summaryLabel: { color: "#A9A2C7", fontSize: 10, marginTop: 4 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }, sectionTitle: { color: "#FFF", fontSize: 17, fontWeight: "700" }, countText: { color: "#A9A2C7", fontSize: 11 }, filterRow: { gap: 8, paddingBottom: 14 },
  paymentCard: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#302A4D", borderWidth: 1, borderColor: "#45405D", borderRadius: 16, padding: 13, marginBottom: 10 }, paymentIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#45366B", alignItems: "center", justifyContent: "center" }, paymentMain: { flex: 1 }, paymentTitle: { color: "#FFF", fontSize: 12, fontWeight: "700" }, meta: { color: "#A9A2C7", fontSize: 10, marginTop: 4 }, paymentRight: { alignItems: "flex-end", maxWidth: 115 }, amount: { color: "#FFF", fontSize: 11, fontWeight: "800", textAlign: "right" }, status: { fontSize: 10, fontWeight: "800", marginTop: 6 },
  center: { alignItems: "center", padding: 28, gap: 10 }, muted: { color: "#A9A2C7", fontSize: 11, lineHeight: 17 }, emptyCard: { backgroundColor: "#302A4D", borderRadius: 16, padding: 22, alignItems: "center", borderWidth: 1, borderColor: "#45405D" }, emptyTitle: { color: "#FFF", fontSize: 14, fontWeight: "700", marginBottom: 7, textAlign: "center" },
});
