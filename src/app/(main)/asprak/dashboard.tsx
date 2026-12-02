import BackButton from "@/components/ui/backButton";
import { firestore } from "@/config/firebase";
import { useSesi } from "@/context/SesiContext";
import { formatTanggal, type Sesi } from "@/services/sessionService";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "@react-native-firebase/firestore";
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

// ---------------------------------------------------------------------------
// Pengaturan data keuangan (milik Anggota 3). Sesuaikan jika nama berbeda.
// Field yang dibaca per dokumen: nama, nominal, status ("success" = lunas),
// paidAt / createdAt (Timestamp).
// ---------------------------------------------------------------------------
const KOLEKSI_TAGIHAN = "tagihan";

type Periode = "hari" | "minggu" | "bulan";

const PERIODE: { key: Periode; label: string }[] = [
  { key: "hari", label: "Hari ini" },
  { key: "minggu", label: "Minggu ini" },
  { key: "bulan", label: "Bulan ini" },
];

type LabRingkas = { id: string; nama: string; lokasi: string; aktif: boolean };

type Tagihan = {
  id: string;
  nama: string;
  nominal: number;
  status: string;
  waktu: Date | null;
};

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

/** Rentang [awal, akhir) untuk filter hari / minggu (Senin-Minggu) / bulan. */
function rentang(periode: Periode, now: Date): [Date, Date] {
  const awal = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (periode === "hari") {
    return [
      awal,
      new Date(awal.getFullYear(), awal.getMonth(), awal.getDate() + 1),
    ];
  }

  if (periode === "minggu") {
    const selisih = (awal.getDay() + 6) % 7; // Senin = 0
    const senin = new Date(
      awal.getFullYear(),
      awal.getMonth(),
      awal.getDate() - selisih,
    );
    return [
      senin,
      new Date(senin.getFullYear(), senin.getMonth(), senin.getDate() + 7),
    ];
  }

  return [
    new Date(now.getFullYear(), now.getMonth(), 1),
    new Date(now.getFullYear(), now.getMonth() + 1, 1),
  ];
}

const dalamRentang = (d: Date | null, awal: Date, akhir: Date) =>
  !!d && d >= awal && d < akhir;

const rupiah = (n: number) =>
  `Rp ${Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

const toDate = (v: unknown): Date | null =>
  v && typeof (v as { toDate?: unknown }).toDate === "function"
    ? (v as { toDate: () => Date }).toDate()
    : null;

// ---------------------------------------------------------------------------
// Layar
// ---------------------------------------------------------------------------

export default function DashboardScreen() {
  const { daftarSesi, loading: loadingSesi, error: errorSesi } = useSesi();

  const [periode, setPeriode] = useState<Periode>("minggu");
  const [sekarang, setSekarang] = useState(() => new Date());

  const [daftarLab, setDaftarLab] = useState<LabRingkas[]>([]);
  const [jumlahPraktikan, setJumlahPraktikan] = useState<number | null>(null);
  const [tagihan, setTagihan] = useState<Tagihan[]>([]);
  const [keuanganError, setKeuanganError] = useState(false);

  // Perbarui jam tiap menit supaya "berlangsung / mendatang" tetap akurat.
  useEffect(() => {
    const id = setInterval(() => setSekarang(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Laboratorium
  useEffect(() => {
    return onSnapshot(
      collection(firestore, "laboratorium"),
      (snap) =>
        setDaftarLab(
          snap.docs.map((d) => {
            const x = d.data();
            const lokasi = [x.gedung, x.lantai ? `Lantai ${x.lantai}` : ""]
              .filter(Boolean)
              .join(", ");
            return {
              id: d.id,
              nama: x.nama ?? "(tanpa nama)",
              lokasi,
              aktif: x.aktif !== false,
            };
          }),
        ),
      (e) => console.warn("Dashboard: lab gagal dimuat", e),
    );
  }, []);

  // Jumlah praktikan
  useEffect(() => {
    return onSnapshot(
      query(collection(firestore, "users"), where("role", "==", "praktikan")),
      (snap) => setJumlahPraktikan(snap.size),
      (e) => {
        console.warn("Dashboard: praktikan gagal dimuat", e);
        setJumlahPraktikan(null);
      },
    );
  }, []);

  // Riwayat keuangan (denda). Gagal/kosong tidak boleh merusak dashboard.
  useEffect(() => {
    return onSnapshot(
      collection(firestore, KOLEKSI_TAGIHAN),
      (snap) => {
        setKeuanganError(false);
        setTagihan(
          snap.docs
            .map((d) => {
              const x = d.data();
              return {
                id: d.id,
                nama: x.nama ?? x.namaPraktikan ?? "Praktikan",
                nominal: Number(x.nominal ?? 0),
                status: String(x.status ?? "pending"),
                waktu: toDate(x.paidAt) ?? toDate(x.createdAt),
              };
            })
            .sort(
              (a, b) => (b.waktu?.getTime() ?? 0) - (a.waktu?.getTime() ?? 0),
            ),
        );
      },
      (e) => {
        console.warn("Dashboard: tagihan belum bisa dibaca", e);
        setKeuanganError(true);
        setTagihan([]);
      },
    );
  }, []);

  const [awal, akhir] = useMemo(
    () => rentang(periode, sekarang),
    [periode, sekarang],
  );

  const namaLab = useMemo(() => {
    const m = new Map<string, string>();
    daftarLab.forEach((l) => m.set(l.id, l.nama));
    return m;
  }, [daftarLab]);

  const sesiPeriode = useMemo(
    () => daftarSesi.filter((s) => dalamRentang(s.startAt, awal, akhir)),
    [daftarSesi, awal, akhir],
  );

  // Sedang berlangsung: semua sesi yang statusnya open (tidak bergantung periode).
  const berlangsung = daftarSesi.filter((s) => s.statusDb === "open");

  const mendatang = sesiPeriode
    .filter(
      (s) =>
        s.statusDb === "draft" && s.startAt && s.startAt.getTime() >= sekarang.getTime(),
    )
    .sort((a, b) => a.startAt!.getTime() - b.startAt!.getTime());

  const riwayat = sesiPeriode
    .filter((s) => s.statusDb === "closed")
    .sort((a, b) => (b.startAt?.getTime() ?? 0) - (a.startAt?.getTime() ?? 0));

  // Status kegiatan per laboratorium
  const statusLab = (labId: string) => {
    const milik = daftarSesi.filter((s) => s.labId === labId);

    if (milik.some((s) => s.statusDb === "open")) {
      return { teks: "Sedang berlangsung", warna: "#3DBE7A" };
    }

    const berikut = milik
      .filter(
        (s) =>
          s.statusDb === "draft" &&
          s.startAt &&
          s.startAt.getTime() >= sekarang.getTime(),
      )
      .sort((a, b) => a.startAt!.getTime() - b.startAt!.getTime())[0];

    if (berikut) {
      return {
        teks: `Berikutnya: ${formatTanggal(berikut.tanggal)}, ${berikut.waktuMulai}`,
        warna: "#B99AFF",
      };
    }

    return { teks: "Tidak ada kegiatan", warna: "#A6A2BA" };
  };

  // Keuangan pada periode terpilih
  const tagihanPeriode = tagihan.filter((t) =>
    dalamRentang(t.waktu, awal, akhir),
  );
  const totalMasuk = tagihanPeriode
    .filter((t) => t.status === "success")
    .reduce((sum, t) => sum + t.nominal, 0);

  if (loadingSesi) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator color="#A5A2FF" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      <LinearGradient
        colors={["#4B3A8F", "#282442"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <BackButton />
        <Text style={styles.brand}>LABTRACK</Text>
        <Text style={styles.title}>Dashboard Laboratorium</Text>
        <Text style={styles.subtitle}>
          Pantau kegiatan praktikum, jadwal, dan riwayat denda.
        </Text>
      </LinearGradient>

      {/* Filter periode */}
      <View style={styles.filterRow}>
        {PERIODE.map((p) => {
          const aktif = p.key === periode;
          return (
            <TouchableOpacity
              key={p.key}
              style={[styles.chip, aktif && styles.chipActive]}
              activeOpacity={0.8}
              onPress={() => setPeriode(p.key)}
            >
              <Text style={[styles.chipText, aktif && styles.chipTextActive]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {errorSesi && <Text style={styles.errorText}>{errorSesi}</Text>}

      {/* Ringkasan */}
      <View style={styles.statGrid}>
        <Stat icon="flask-outline" nilai={String(daftarLab.length)} label="Laboratorium" />
        <Stat
          icon="account-group-outline"
          nilai={jumlahPraktikan === null ? "-" : String(jumlahPraktikan)}
          label="Praktikan"
        />
        <Stat icon="calendar-check-outline" nilai={String(sesiPeriode.length)} label="Sesi (periode)" />
        <Stat icon="play-circle-outline" nilai={String(berlangsung.length)} label="Berlangsung" />
      </View>

      {/* Status per laboratorium */}
      <Bagian judul="Status Laboratorium">
        {daftarLab.length === 0 ? (
          <Kosong teks="Belum ada laboratorium." />
        ) : (
          daftarLab.map((lab) => {
            const st = statusLab(lab.id);
            return (
              <View key={lab.id} style={styles.row}>
                <View style={[styles.dot, { backgroundColor: st.warna }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{lab.nama}</Text>
                  {!!lab.lokasi && (
                    <Text style={styles.rowMeta}>{lab.lokasi}</Text>
                  )}
                  <Text style={[styles.rowMeta, { color: st.warna }]}>
                    {st.teks}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </Bagian>

      {/* Sedang berlangsung */}
      <Bagian judul={`Sedang Berlangsung (${berlangsung.length})`}>
        {berlangsung.length === 0 ? (
          <Kosong teks="Tidak ada sesi yang sedang berlangsung." />
        ) : (
          berlangsung.map((s) => <BarisSesi key={s.id} sesi={s} lab={namaLab.get(s.labId)} />)
        )}
      </Bagian>

      {/* Mendatang */}
      <Bagian judul={`Jadwal Mendatang (${mendatang.length})`}>
        {mendatang.length === 0 ? (
          <Kosong teks="Tidak ada jadwal mendatang pada periode ini." />
        ) : (
          mendatang.map((s) => <BarisSesi key={s.id} sesi={s} lab={namaLab.get(s.labId)} />)
        )}
      </Bagian>

      {/* Riwayat kegiatan */}
      <Bagian judul={`Riwayat Kegiatan (${riwayat.length})`}>
        {riwayat.length === 0 ? (
          <Kosong teks="Belum ada kegiatan selesai pada periode ini." />
        ) : (
          riwayat.slice(0, 10).map((s) => <BarisSesi key={s.id} sesi={s} lab={namaLab.get(s.labId)} />)
        )}
        {riwayat.length > 10 && (
          <Text style={styles.more}>+ {riwayat.length - 10} kegiatan lainnya</Text>
        )}
      </Bagian>

      {/* Riwayat keuangan */}
      <Bagian judul="Riwayat Keuangan (Denda)">
        {keuanganError ? (
          <Kosong teks="Data tagihan belum tersedia atau belum bisa diakses." />
        ) : (
          <>
            <View style={styles.moneyBox}>
              <Text style={styles.moneyLabel}>Denda terbayar (periode ini)</Text>
              <Text style={styles.moneyValue}>{rupiah(totalMasuk)}</Text>
            </View>

            {tagihanPeriode.length === 0 ? (
              <Kosong teks="Belum ada transaksi denda pada periode ini." />
            ) : (
              tagihanPeriode.slice(0, 10).map((t) => (
                <View key={t.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{t.nama}</Text>
                    <Text style={styles.rowMeta}>
                      {t.waktu ? formatTanggal(
                        `${t.waktu.getFullYear()}-${String(t.waktu.getMonth() + 1).padStart(2, "0")}-${String(t.waktu.getDate()).padStart(2, "0")}`,
                      ) : "-"}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Text style={styles.rowTitle}>{rupiah(t.nominal)}</Text>
                    <View
                      style={[
                        styles.badge,
                        t.status === "success"
                          ? styles.badgeOk
                          : t.status === "failed"
                            ? styles.badgeFail
                            : styles.badgePending,
                      ]}
                    >
                      <Text style={styles.badgeText}>{t.status}</Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </Bagian>
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Komponen kecil
// ---------------------------------------------------------------------------

function Stat({
  icon,
  nilai,
  label,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  nilai: string;
  label: string;
}) {
  return (
    <View style={styles.stat}>
      <MaterialCommunityIcons name={icon} size={22} color="#B99AFF" />
      <Text style={styles.statValue}>{nilai}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{judul}</Text>
      <View style={{ gap: 8 }}>{children}</View>
    </View>
  );
}

function Kosong({ teks }: { teks: string }) {
  return <Text style={styles.empty}>{teks}</Text>;
}

function BarisSesi({ sesi, lab }: { sesi: Sesi; lab?: string }) {
  const warna =
    sesi.statusDb === "open"
      ? "#3DBE7A"
      : sesi.statusDb === "draft"
        ? "#B99AFF"
        : "#A6A2BA";

  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: warna }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {sesi.mataPraktikum} • Kelas {sesi.kelas}
        </Text>
        <Text style={styles.rowMeta}>
          {formatTanggal(sesi.tanggal)} • {sesi.waktuMulai} - {sesi.waktuSelesai}
        </Text>
        <Text style={styles.rowMeta}>{lab ?? "Lab tidak diketahui"}</Text>
      </View>
      <Text style={[styles.statusText, { color: warna }]}>{sesi.status}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1E1B35" },
  center: { alignItems: "center", justifyContent: "center" },
  content: { paddingBottom: 48 },

  header: {
    paddingTop: 35,
    paddingBottom: 27,
    paddingHorizontal: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  brand: {
    color: "#B99AFF",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 9,
  },
  title: { color: "#FFFFFF", fontSize: 23, fontWeight: "800", marginBottom: 7 },
  subtitle: { color: "#E2D9F5", fontSize: 12, lineHeight: 19 },

  filterRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, marginTop: 18 },
  chip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#342E50",
  },
  chipActive: { backgroundColor: "#625ff0" },
  chipText: { color: "#A6A2BA", fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: "#FFFFFF" },

  errorText: { color: "#F18A8A", fontSize: 12, marginHorizontal: 20, marginTop: 12 },

  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  stat: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "#282442",
    borderRadius: 16,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: "#49415F",
  },
  statValue: { color: "#FFFFFF", fontSize: 24, fontWeight: "800" },
  statLabel: { color: "#A6A2BA", fontSize: 11 },

  section: { paddingHorizontal: 20, marginTop: 24 },
  sectionTitle: { color: "#FFFFFF", fontSize: 15, fontWeight: "800", marginBottom: 10 },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#282442",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "#49415F",
  },
  dot: { width: 9, height: 9, borderRadius: 5 },
  rowTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  rowMeta: { color: "#A6A2BA", fontSize: 11, marginTop: 2 },
  statusText: { fontSize: 11, fontWeight: "700" },
  empty: { color: "#A6A2BA", fontSize: 12, textAlign: "center", paddingVertical: 12 },
  more: { color: "#A6A2BA", fontSize: 11, textAlign: "center", marginTop: 4 },

  moneyBox: {
    backgroundColor: "#342E50",
    borderRadius: 14,
    padding: 14,
  },
  moneyLabel: { color: "#A6A2BA", fontSize: 11 },
  moneyValue: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", marginTop: 4 },

  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  badgeOk: { backgroundColor: "#1F6F4A" },
  badgeFail: { backgroundColor: "#A33B3B" },
  badgePending: { backgroundColor: "#8A6A1F" },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
});
