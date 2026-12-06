import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { collection, onSnapshot } from "@react-native-firebase/firestore";

import { useAuth } from "@/context/AuthContext";
import AppCard from "@/components/ui/appCard";
import AppSectionTitle from "@/components/ui/appSectionTitle";
import { useSesi } from "@/context/SesiContext";
import { useJadwal } from "@/hooks/useJadwal";
import { firestore } from "@/config/firebase";
import {
  listenSemuaLaboratorium,
  type Laboratorium,
} from "@/services/laboratoriumService";
import type { Sesi } from "@/services/sessionService";

const pad = (n: number) => String(n).padStart(2, "0");
const isoTanggal = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function waktuKeMenit(value?: string) {
  if (!value) return -1;
  const match = value.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatTanggal(iso?: string) {
  if (!iso) return "Tanggal belum tersedia";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusSesi(sesi: Sesi, sekarang: Date) {
  const hariIni = isoTanggal(sekarang);
  if (sesi.tanggal < hariIni || sesi.statusDb === "closed") return "Selesai";
  if (sesi.tanggal > hariIni) return "Akan datang";

  const menitSekarang = sekarang.getHours() * 60 + sekarang.getMinutes();
  const mulai = waktuKeMenit(sesi.waktuMulai);
  const selesai = waktuKeMenit(sesi.waktuSelesai);

  if (sesi.statusDb === "open" && mulai >= 0 && selesai >= 0 &&
      menitSekarang >= mulai && menitSekarang <= selesai) return "Berlangsung";
  if (mulai >= 0 && menitSekarang < mulai) return "Akan datang";
  if (selesai >= 0 && menitSekarang > selesai) return "Selesai";
  return sesi.statusDb === "open" ? "Berlangsung" : "Terjadwal";
}

function InfoStat({
  icon,
  label,
  value,
  accent = "#B99AFF",
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string | number;
  accent?: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: `${accent}20` }]}>
        <MaterialCommunityIcons name={icon} size={21} color={accent} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function AslabDashboard() {
  const router = useRouter();
  const { profile } = useAuth();
  const { daftarSesi, loading: sesiLoading } = useSesi();
  const { jadwal, loading: jadwalLoading } = useJadwal();
  const [laboratorium, setLaboratorium] = useState<Laboratorium[]>([]);
  const [loadingLab, setLoadingLab] = useState(true);
  const [jumlahPraktikan, setJumlahPraktikan] = useState(0);
  const [daftarTagihan, setDaftarTagihan] = useState<any[]>([]);
  const [loadingTagihan, setLoadingTagihan] = useState(true);
  const [loadingPraktikan, setLoadingPraktikan] = useState(true);
  const [sekarang, setSekarang] = useState(new Date());

  const namaAslab = profile?.nama ?? "Aslab";

  useEffect(() => {
    const stop = listenSemuaLaboratorium(
      (data) => {
        setLaboratorium(data.filter((lab) => lab.aktif));
        setLoadingLab(false);
      },
      (error) => {
        console.error("Gagal memuat laboratorium dashboard:", error);
        setLoadingLab(false);
      },
    );
    return stop;
  }, []);

  useEffect(() => {
    const stop = onSnapshot(
      collection(firestore, "penempatanPraktikan"),
      (snapshot) => {
        const uidAktif = new Set<string>();
        snapshot.docs.forEach((item) => {
          const data = item.data();
          if (data.aktif === true && data.status === "active" &&
              typeof data.uid === "string" && data.uid.length > 0) {
            uidAktif.add(data.uid);
          }
        });
        setJumlahPraktikan(uidAktif.size);
        setLoadingPraktikan(false);
      },
      (error) => {
        console.error("Gagal menghitung praktikan:", error);
        setLoadingPraktikan(false);
      },
    );
    return stop;
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setSekarang(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const stop = onSnapshot(
      collection(firestore, "tagihan"),
      (snapshot) => {
        const items = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        items.sort((a: any, b: any) => {
          const waktuA = a.tanggalTagihan?.toDate?.()?.getTime?.() ?? 0;
          const waktuB = b.tanggalTagihan?.toDate?.()?.getTime?.() ?? 0;
          return waktuB - waktuA;
        });
        setDaftarTagihan(items);
        setLoadingTagihan(false);
      },
      (error) => {
        console.error("Gagal memuat riwayat pembayaran:", error);
        setLoadingTagihan(false);
      },
    );
    return stop;
  }, []);

  // Satu daftar gabungan: sesi berlangsung, terjadwal, dan sesi yang sudah selesai.
  const daftarJadwalDashboard = useMemo(
    () => [...daftarSesi].sort((a, b) => {
      const urutan = (s: Sesi) => {
        const status = statusSesi(s, sekarang);
        if (status === "Akan datang" || status === "Terjadwal") return 0;
        if (status === "Berlangsung") return 1;
        return 2;
      };
      return urutan(a) - urutan(b) ||
        `${a.tanggal} ${a.waktuMulai}`.localeCompare(`${b.tanggal} ${b.waktuMulai}`);
    }),
    [daftarSesi, sekarang],
  );

  const loading = sesiLoading || jadwalLoading || loadingLab || loadingPraktikan;
  const totalJadwal = jadwal.length;
  const formatRupiah = (nominal: number) => `Rp${Number(nominal || 0).toLocaleString("id-ID")}`;
  const formatWaktuTagihan = (item: any) => {
    const date = item.tanggalTagihan?.toDate?.() ?? item.waktuPembayaran?.toDate?.();
    return date instanceof Date ? date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "Tanggal tidak tersedia";
  };

  const renderSesi = (sesi: Sesi) => {
    const lab = laboratorium.find((item) => item.id === sesi.labId);
    const status = statusSesi(sesi, sekarang);
    const warna = status === "Berlangsung" ? "#69D9A3" :
      status === "Selesai" ? "#A9A2C7" : "#D8B4FE";

    return (
      <View key={sesi.id} style={styles.listCard}>
        <View style={styles.listIcon}>
          <MaterialCommunityIcons name="book-open-variant" size={20} color="#B99AFF" />
        </View>
        <View style={styles.listContent}>
          <Text style={styles.listTitle} numberOfLines={1}>
            {sesi.mataPraktikum || "Praktikum"}
          </Text>
          <Text style={styles.listMeta}>
            {formatTanggal(sesi.tanggal)} · {sesi.waktuMulai || "--:--"}–{sesi.waktuSelesai || "--:--"}
          </Text>
          <Text style={styles.listMeta}>
            {lab?.nama ?? "Laboratorium tidak diketahui"} · Kelas {sesi.kelas || "-"}
          </Text>
        </View>
        <Text style={[styles.statusText, { color: warna }]}>{status}</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
      >
        <LinearGradient
          colors={["#7928CA", "#512DA8", "#29215C"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerBanner}
        >
          <View style={styles.headerDecoration} />
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.avatarCircle}
              onPress={() => router.push("/profile")}
              activeOpacity={0.85}
            >
              <Ionicons name="person" size={25} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={styles.headerTextCol}>
              <Text style={styles.helloText}>Halo, Aslab!</Text>
              <Text style={styles.userName} numberOfLines={1}>{namaAslab}</Text>
            </View>
            <TouchableOpacity
              style={styles.notifButton}
              activeOpacity={0.8}
              onPress={() => router.push("/aslab/jadwal" as any)}
            >
              <Ionicons name="calendar-outline" size={23} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          <AppCard gradientColors={["#39325E", "#292542", "#25213C"]} style={styles.summaryCard}>
            <AppSectionTitle title="Ringkasan" />
            <View style={styles.statsGrid}>
              <InfoStat icon="domain" label="Laboratorium Aktif" value={loadingLab ? "…" : laboratorium.length} />
              <InfoStat icon="account-group" label="Praktikan Terdaftar" value={loadingPraktikan ? "…" : jumlahPraktikan} accent="#69D9A3" />
              <InfoStat icon="calendar-month" label="Total Jadwal" value={jadwalLoading ? "…" : totalJadwal} accent="#E6BC70" />
              <InfoStat icon="clipboard-check-outline" label="Total Sesi" value={sesiLoading ? "…" : daftarSesi.length} accent="#D8B4FE" />
            </View>
          </AppCard>

          <AppCard gradientColors={["#39325E", "#292542"]} style={styles.menuCard}>
            <AppSectionTitle title="Menu Utama" />
            <View style={styles.menuGrid}>
              <TouchableOpacity style={styles.menuBox} onPress={() => router.push("/aslab/lab" as any)} activeOpacity={0.8}>
                <LinearGradient colors={["#7651C9", "#49358B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.menuIconCircle}>
                  <MaterialCommunityIcons name="domain" size={23} color="#FFFFFF" />
                </LinearGradient>
                <Text style={styles.menuLabel}>Lab</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.menuBox} onPress={() => router.push("/aslab/jadwal" as any)} activeOpacity={0.8}>
                <LinearGradient colors={["#7651C9", "#49358B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.menuIconCircle}>
                  <MaterialCommunityIcons name="calendar-month" size={23} color="#FFFFFF" />
                </LinearGradient>
                <Text style={styles.menuLabel}>Jadwal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.menuBox} onPress={() => router.push("/aslab/sesi" as any)} activeOpacity={0.8}>
                <LinearGradient colors={["#7651C9", "#49358B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.menuIconCircle}>
                  <MaterialCommunityIcons name="clipboard-list-outline" size={23} color="#FFFFFF" />
                </LinearGradient>
                <Text style={styles.menuLabel}>Sesi</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.menuBox} onPress={() => router.push("/aslab/keuangan" as any)} activeOpacity={0.8}>
                <LinearGradient colors={["#7651C9", "#49358B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.menuIconCircle}>
                  <MaterialCommunityIcons name="wallet-outline" size={23} color="#FFFFFF" />
                </LinearGradient>
                <Text style={styles.menuLabel}>Keuangan</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.menuBox} onPress={() => router.push("/aslab/riwayat" as any)} activeOpacity={0.8}>
                <LinearGradient colors={["#7651C9", "#49358B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.menuIconCircle}>
                  <MaterialCommunityIcons name="history" size={23} color="#FFFFFF" />
                </LinearGradient>
                <Text style={styles.menuLabel}>Riwayat</Text>
              </TouchableOpacity>
            </View>
          </AppCard>

          <AppCard gradientColors={["#39325E", "#292542", "#25213C"]} style={styles.scheduleCard}>
            <AppSectionTitle title="Status Laboratorium" />
            {loadingLab || sesiLoading ? (
              <View style={styles.loadingBox}><ActivityIndicator color="#B58AFF" /><Text style={styles.mutedText}>Memuat status laboratorium...</Text></View>
            ) : laboratorium.length ? (
              <ScrollView style={styles.scheduleListScroll} nestedScrollEnabled showsVerticalScrollIndicator>
                {laboratorium.map((lab) => {
                  const sedangDipakai = daftarSesi.some((sesi) => sesi.labId === lab.id && statusSesi(sesi, sekarang) === "Berlangsung");
                  return (
                    <View key={lab.id} style={styles.listCard}>
                      <View style={styles.listIcon}><MaterialCommunityIcons name="domain" size={20} color="#B99AFF" /></View>
                      <View style={styles.listContent}>
                        <Text style={styles.listTitle} numberOfLines={1}>{lab.nama}</Text>
                        <Text style={styles.listMeta}>{lab.kode || "Kode laboratorium tidak tersedia"}</Text>
                      </View>
                      <Text style={[styles.statusText, { color: sedangDipakai ? "#69D9A3" : "#D8B4FE" }]}>{sedangDipakai ? "Digunakan" : "Tersedia"}</Text>
                    </View>
                  );
                })}
              </ScrollView>
            ) : <Text style={styles.emptyText}>Belum ada data laboratorium.</Text>}
          </AppCard>

          <AppCard gradientColors={["#39325E", "#292542", "#25213C"]} style={styles.scheduleCard}>
            <View style={styles.scheduleHeader}>
              <AppSectionTitle title={`Jadwal Praktikum (${daftarJadwalDashboard.length})`} />
              <TouchableOpacity onPress={() => router.push("/aslab/jadwal" as any)} activeOpacity={0.8}>
                <Text style={styles.seeAllText}>Lihat semua</Text>
              </TouchableOpacity>
            </View>
            {loading ? (
              <View style={styles.loadingBox}><ActivityIndicator color="#B58AFF" /><Text style={styles.mutedText}>Memuat jadwal...</Text></View>
            ) : daftarJadwalDashboard.length ? (
              <ScrollView style={styles.scheduleListScroll} nestedScrollEnabled showsVerticalScrollIndicator keyboardShouldPersistTaps="handled">
                {daftarJadwalDashboard.map(renderSesi)}
              </ScrollView>
            ) : <Text style={styles.emptyText}>Belum ada jadwal praktikum.</Text>}
          </AppCard>

          <AppCard gradientColors={["#39325E", "#292542", "#25213C"]} style={styles.scheduleCard}>
            <View style={styles.scheduleHeader}>
              <AppSectionTitle title="Riwayat Pembayaran" />
              <TouchableOpacity onPress={() => router.push("/aslab/keuangan" as any)} activeOpacity={0.8}>
                <Text style={styles.seeAllText}>Lihat semua</Text>
              </TouchableOpacity>
            </View>
            {loadingTagihan ? (
              <View style={styles.loadingBox}><ActivityIndicator color="#B58AFF" /><Text style={styles.mutedText}>Memuat pembayaran...</Text></View>
            ) : daftarTagihan.length ? (
              <ScrollView style={styles.scheduleListScroll} nestedScrollEnabled showsVerticalScrollIndicator keyboardShouldPersistTaps="handled">
                {daftarTagihan.slice(0, 10).map((item: any) => {
                  const berhasil = item.status === "success";
                  const statusLabel = berhasil ? "Berhasil" : item.status === "pending" ? "Pending" : "Gagal";
                  return (
                    <View key={item.id} style={styles.listCard}>
                      <View style={styles.listIcon}><MaterialCommunityIcons name="wallet-outline" size={20} color="#B99AFF" /></View>
                      <View style={styles.listContent}>
                        <Text style={styles.listTitle} numberOfLines={1}>{item.jenis || "Denda praktikum"}</Text>
                        <Text style={styles.listMeta}>{formatWaktuTagihan(item)} · {formatRupiah(item.nominal)}</Text>
                      </View>
                      <Text style={[styles.statusText, { color: berhasil ? "#69D9A3" : item.status === "pending" ? "#E6BC70" : "#F28B9B" }]}>{statusLabel}</Text>
                    </View>
                  );
                })}
              </ScrollView>
            ) : <Text style={styles.emptyText}>Belum ada riwayat pembayaran.</Text>}
          </AppCard>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1E1B35" },
  scrollContent: { paddingTop: 0, paddingBottom: 36 },
  headerBanner: {
    paddingTop: 58, paddingBottom: 78, paddingHorizontal: 22,
    borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: "visible",
  },
  headerDecoration: {
    position: "absolute", width: 190, height: 190, borderRadius: 95,
    backgroundColor: "rgba(255,255,255,0.06)", right: -55, top: -55,
  },
  headerRow: { flexDirection: "row", alignItems: "center" },
  avatarCircle: {
    width: 50, height: 50, borderRadius: 25, backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1.5, borderColor: "rgba(255,255,255,0.45)", alignItems: "center",
    justifyContent: "center", marginRight: 14,
  },
  headerTextCol: { flex: 1 },
  helloText: { color: "#E4D8FF", fontSize: 13, fontWeight: "500", marginBottom: 3 },
  userName: { color: "#FFFFFF", fontSize: 21, fontWeight: "700", letterSpacing: 0.2 },
  notifButton: { padding: 9, backgroundColor: "rgba(255,255,255,0.13)", borderRadius: 13 },
  body: { paddingHorizontal: 20, marginTop: -42 },
  summaryCard: { marginBottom: 18, borderRadius: 22, padding: 20 },
  menuCard: { marginBottom: 18, borderRadius: 22, padding: 20 },
  scheduleCard: { marginBottom: 18, borderRadius: 22, padding: 20 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: {
    width: "48%", flexGrow: 1, backgroundColor: "rgba(255,255,255,0.055)",
    borderRadius: 15, padding: 13, borderWidth: 1, borderColor: "rgba(255,255,255,0.07)",
  },
  statIcon: {
    width: 36, height: 36, borderRadius: 12, alignItems: "center",
    justifyContent: "center", marginBottom: 8,
  },
  statValue: { color: "#FFFFFF", fontSize: 22, fontWeight: "800" },
  statLabel: { color: "#B8B1D0", fontSize: 10, marginTop: 4 },
  menuGrid: {
    flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start",
    columnGap: 12, rowGap: 13,
  },
  menuBox: {
    width: "30%", aspectRatio: 1, backgroundColor: "rgba(255,255,255,0.055)",
    borderRadius: 17, borderWidth: 1, borderColor: "rgba(255,255,255,0.07)",
    alignItems: "center", justifyContent: "center", padding: 8,
  },
  menuIconCircle: {
    width: 43, height: 43, borderRadius: 15, alignItems: "center",
    justifyContent: "center", marginBottom: 9,
  },
  menuLabel: { color: "#F0EDF9", fontSize: 12, fontWeight: "600", textAlign: "center" },
  scheduleHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  seeAllText: { color: "#C7A7FF", fontSize: 11, fontWeight: "700", marginLeft: 8 },
  scheduleListScroll: { height: 250, marginTop: 8 },
  loadingBox: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, minHeight: 70 },
  mutedText: { color: "#A9A2C7", fontSize: 11 },
  listCard: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: "rgba(255,255,255,0.055)", borderRadius: 14,
    padding: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.07)", marginBottom: 8,
  },
  listIcon: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: "#45366B",
    alignItems: "center", justifyContent: "center",
  },
  listContent: { flex: 1 },
  listTitle: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  listMeta: { color: "#A9A2C7", fontSize: 10, marginTop: 4 },
  statusText: { fontSize: 10, fontWeight: "800", maxWidth: 78, textAlign: "right" },
  emptyText: { color: "#A9A2C7", fontSize: 11, lineHeight: 17, paddingVertical: 12 },
});
