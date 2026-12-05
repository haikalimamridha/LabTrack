import { useAuth } from "@/context/AuthContext";
import {
    buatPembayaran,
    subscribeTagihanSaya,
    type Tagihan,
} from "@/services/tagihanService";

import { buatPembayaranUjiCoba } from "@/services/tagihanService";

import BackButton from "@/components/ui/backButton";

import { firestore } from "@/config/firebase";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { doc, getDoc } from "@react-native-firebase/firestore";
import { useEffect, useState } from "react";

import {
    ActivityIndicator,
    Alert,
    FlatList,
    Linking,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export default function TagihanScreen() {
  const { profile } = useAuth();

  const [tagihan, setTagihan] = useState<Tagihan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [membayarId, setMembayarId] = useState<string | null>(null);
  const [loadingUjiCoba, setLoadingUjiCoba] = useState(false);

  type InfoSesi = {
    mataPraktikum?: string;
    kode?: string;
    hari?: string;
    tanggal?: any;
    waktuMulai?: string;
    waktuSelesai?: string;
    };

    const [daftarInfoSesi, setDaftarInfoSesi] = useState<
    Record<string, InfoSesi>
    >({});

  useEffect(() => {
    const uid = profile?.uid;

    if (!uid) {
      setLoading(false);
      return;
    }

    const unsubscribe = subscribeTagihanSaya(
      uid,
      (data) => {
        setTagihan(data);
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Gagal memuat tagihan:", err);
        setError("Tidak dapat memuat tagihan. Periksa koneksi internet.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [profile?.uid]);

  useEffect(() => {
    let aktif = true;

    const muatInfoSesi = async () => {
        const sesiIds = [
        ...new Set(
            tagihan
            .map((item) => item.sesiId)
            .filter((id): id is string => !!id)
        ),
        ];

        const belumDimuat = sesiIds.filter(
        (id) => !daftarInfoSesi[id]
        );

        if (belumDimuat.length === 0) return;

        const hasil = await Promise.all(
        belumDimuat.map(async (id) => {
            if (id === "test_sesi") {
            return [
                id,
                { mataPraktikum: "Uji Coba Pembayaran" },
            ] as const;
            }

            try {
            const sesiRef = doc(firestore, "sessions", id);
            const sesiSnap = await getDoc(sesiRef);

            if (!sesiSnap.exists()) {
                return [id, {}] as const;
            }

            const data = sesiSnap.data();

            return [
                id,
                {
                mataPraktikum: data.mataPraktikum,
                kode: data.kode,
                hari: data.hari,
                tanggal: data.tanggal,
                waktuMulai: data.waktuMulai,
                waktuSelesai: data.waktuSelesai,
                },
            ] as const;
            } catch (err) {
            console.error(`Gagal memuat sesi ${id}:`, err);
            return [id, {}] as const;
            }
        })
        );

        if (!aktif) return;

        setDaftarInfoSesi((sebelumnya) => ({
        ...sebelumnya,
        ...Object.fromEntries(hasil),
        }));
    };

    muatInfoSesi();

    return () => {
        aktif = false;
    };
    }, [tagihan, daftarInfoSesi]);

  const totalTagihan = tagihan.reduce(
    (total, item) => total + Number(item.nominal || 0),
    0
  );

  const totalBelumBayar = tagihan
    .filter((item) => item.status === "pending")
    .reduce((total, item) => total + Number(item.nominal || 0), 0);

  const jumlahLunas = tagihan.filter(
    (item) => item.status === "success"
  ).length;

  const formatRupiah = (nominal: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(nominal);

  const formatTanggalTagihan = (item: Tagihan) => {
    const date = item.tanggalTagihan?.toDate?.();

    if (!date) return "-";

    return date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };
    const handleBayarUjiCoba = async () => {
        try {
            setLoadingUjiCoba(true);

            console.log("Memulai pembayaran uji coba...");

            const hasil = await buatPembayaranUjiCoba();

            console.log("Respons pembayaran:", hasil);

            if (!hasil.success || !hasil.data?.paymentUrl) {
            throw new Error(hasil.message || "URL pembayaran tidak tersedia.");
            }

            await Linking.openURL(hasil.data.paymentUrl);
        } catch (error: any) {
            console.error("Pembayaran uji coba gagal:", error);

            Alert.alert(
            "Pembayaran Gagal",
            error.message || "Terjadi kesalahan."
            );
        } finally {
            setLoadingUjiCoba(false);
        }
    };
    const formatTanggal = (value: any) => {
    if (!value) return "-";

    let date: Date;

    if (typeof value.toDate === "function") {
        date = value.toDate();
    } else if (value instanceof Date) {
        date = value;
    } else if (typeof value === "string") {
        // Hindari pergeseran tanggal untuk format YYYY-MM-DD
        const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

        date = match
        ? new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3])
            )
        : new Date(value);
    } else {
        return "-";
    }

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    });
    };

    const formatWaktuTransaksi = (value: any) => {
    if (!value) return null;

    const date =
        typeof value.toDate === "function"
        ? value.toDate()
        : value instanceof Date
            ? value
            : null;

    if (!date || Number.isNaN(date.getTime())) return null;

    return date.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
    };

  const getStatus = (status: Tagihan["status"]) => {
    switch (status) {
      case "success":
        return {
          label: "Lunas",
          color: "#35C98A",
          background: "rgba(53,201,138,0.13)",
          icon: "check-circle" as const,
        };

      case "failed":
        return {
          label: "Gagal / Kedaluwarsa",
          color: "#FF7777",
          background: "rgba(255,119,119,0.13)",
          icon: "alert-circle" as const,
        };

      default:
        return {
          label: "Belum Dibayar",
          color: "#FFC66D",
          background: "rgba(255,198,109,0.13)",
          icon: "clock-outline" as const,
        };
    }
  };

  const handleBayar = async (item: Tagihan) => {
    if (item.status !== "pending") return;

    try {
      setMembayarId(item.id);

      const hasil = await buatPembayaran(item.id);

      await Linking.openURL(hasil.data!.paymentUrl);
    } catch (err) {
      console.error("Gagal membuka pembayaran:", err);

      Alert.alert(
        "Pembayaran Gagal",
        err instanceof Error
          ? err.message
          : "Tidak dapat membuka halaman pembayaran."
      );
    } finally {
      setMembayarId(null);
    }
  };

  const renderItem = ({ item }: { item: Tagihan }) => {
    const status = getStatus(item.status);
    const sedangMembayar = membayarId === item.id;
    const sesi = daftarInfoSesi[item.sesiId];
    const waktuTransaksi = formatWaktuTransaksi(
    item.waktuPembayaran
    );

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.typeBadge}>
            <MaterialCommunityIcons
              name="receipt-text-outline"
              size={14}
              color="#D5C2FF"
            />
            <Text style={styles.typeText}>Denda Keterlambatan</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: status.background },
            ]}
          >
            <MaterialCommunityIcons
              name={status.icon}
              size={13}
              color={status.color}
            />
            <Text style={[styles.statusText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>
        </View>

        <Text style={styles.amountLabel}>Total tagihan</Text>

        <Text style={styles.amount}>
          {formatRupiah(Number(item.nominal || 0))}
        </Text>

        <View style={styles.divider} />

        <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Mata praktikum</Text>
        <Text style={styles.infoValue}>
            {sesi?.mataPraktikum || "Informasi sesi tidak tersedia"}
        </Text>
        </View>

        <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Hari / Tanggal sesi</Text>
        <Text style={styles.infoValue}>
            {sesi?.hari
            ? `${sesi.hari}, ${formatTanggal(sesi.tanggal)}`
            : "-"}
        </Text>
        </View>

        <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Waktu praktikum</Text>
        <Text style={styles.infoValue}>
            {sesi?.waktuMulai && sesi?.waktuSelesai
            ? `${sesi.waktuMulai} - ${sesi.waktuSelesai}`
            : "-"}
        </Text>
        </View>

        <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Tanggal tagihan</Text>
        <Text style={styles.infoValue}>
            {formatTanggalTagihan(item)}
        </Text>
        </View>

        <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Waktu transaksi</Text>
        <Text style={styles.infoValue}>
            {item.status === "success"
            ? waktuTransaksi || "Menunggu konfirmasi waktu"
            : item.status === "pending"
                ? "Belum melakukan pembayaran"
                : waktuTransaksi || "Transaksi gagal"}
        </Text>
        </View>

        <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>ID Tagihan</Text>
        <Text style={styles.infoValue} numberOfLines={1}>
            {item.id}
        </Text>
        </View>

        {item.status === "success" && (
          <View style={styles.paidInfo}>
            <MaterialCommunityIcons
              name="check-decagram"
              size={16}
              color="#35C98A"
            />
            <Text style={styles.paidText}>
              Pembayaran telah dikonfirmasi.
            </Text>
          </View>
        )}

        {item.status === "pending" && (
          <TouchableOpacity
            style={[
              styles.payButton,
              sedangMembayar && styles.payButtonDisabled,
            ]}
            onPress={() => handleBayar(item)}
            disabled={sedangMembayar}
            activeOpacity={0.85}
          >
            {sedangMembayar ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <MaterialCommunityIcons
                  name="credit-card-outline"
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={styles.payButtonText}>Bayar Sekarang</Text>
                <MaterialCommunityIcons
                  name="arrow-right"
                  size={17}
                  color="#FFFFFF"
                />
              </>
            )}
          </TouchableOpacity>
        )}

        {item.status === "failed" && (
          <Text style={styles.failedInfo}>
            Transaksi sebelumnya gagal atau kedaluwarsa. Silakan hubungi
            asisten praktikum untuk tindak lanjut.
          </Text>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={tagihan}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <BackButton />
            <View style={styles.headerRow}>
              <View style={styles.headerTextCol}>
                <Text style={styles.headerTitle}>Tagihan</Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Total belum dibayar</Text>
              <Text style={styles.summaryAmount}>
                {formatRupiah(totalBelumBayar)}
              </Text>

              <View style={styles.summaryFooter}>
                <View>
                  <Text style={styles.summarySmallLabel}>Total tagihan</Text>
                  <Text style={styles.summarySmallValue}>
                    {formatRupiah(totalTagihan)}
                  </Text>
                </View>

                <View style={styles.summaryDivider} />

                <View>
                  <Text style={styles.summarySmallLabel}>Tagihan lunas</Text>
                  <Text style={styles.summarySmallValue}>
                    {jumlahLunas} tagihan
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              onPress={handleBayarUjiCoba}
              disabled={loadingUjiCoba}
              style={[
                styles.payButton,
                { marginBottom: 20 },
                loadingUjiCoba && styles.payButtonDisabled,
              ]}
              activeOpacity={0.85}
            >
              {loadingUjiCoba ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <MaterialCommunityIcons
                    name="flask-outline"
                    size={18}
                    color="#FFFFFF"
                  />
                  <Text style={styles.payButtonText}>
                    Bayar Denda Uji Coba - Rp5.000
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.listHeading}>
              <Text style={styles.sectionTitle}>Riwayat Tagihan</Text>
              <Text style={styles.countText}>
                {tagihan.length} tagihan
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator color="#B58AFF" size="large" />
              <Text style={styles.stateText}>Memuat tagihan...</Text>
            </View>
          ) : error ? (
            <View style={styles.stateCard}>
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={32}
                color="#D5C2FF"
              />
              <Text style={styles.emptyTitle}>Gagal memuat tagihan</Text>
              <Text style={styles.emptyText}>{error}</Text>
            </View>
          ) : (
            <View style={styles.stateCard}>
              <MaterialCommunityIcons
                name="receipt-text-check-outline"
                size={34}
                color="#D5C2FF"
              />
              <Text style={styles.emptyTitle}>Belum Ada Tagihan</Text>
              <Text style={styles.emptyText}>
                Jika kamu terlambat melakukan presensi, tagihan denda akan
                muncul secara otomatis di halaman ini.
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1B3A",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 115,
    width: "100%",
    maxWidth: 960,
    alignSelf: "center",
    flexGrow: 1,
  },

  headerBlock: {
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  headerTextCol: {
    flex: 1,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "700",
  },
  headerSubtitle: {
    color: "#9C98B2",
    fontSize: 12,
    marginTop: 4,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#2F2C44",
    alignItems: "center",
    justifyContent: "center",
  },

  summaryCard: {
    backgroundColor: "#39325E",
    borderRadius: 20,
    padding: 19,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#514778",
  },
  summaryLabel: {
    color: "#C8BFDF",
    fontSize: 12,
    fontWeight: "600",
  },
  summaryAmount: {
    color: "#FFFFFF",
    fontSize: 27,
    fontWeight: "800",
    marginTop: 5,
  },
  summaryFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 19,
    gap: 22,
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: "#625987",
  },
  summarySmallLabel: {
    color: "#B8B1D0",
    fontSize: 10,
    marginBottom: 4,
  },
  summarySmallValue: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },

  listHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  countText: {
    color: "#9C98B2",
    fontSize: 11,
  },

  card: {
    backgroundColor: "#2F2C44",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#3F3A5C",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 17,
    flexWrap: "wrap",
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#3A3654",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  typeText: {
    color: "#D5C2FF",
    fontSize: 10,
    fontWeight: "700",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
  },
  amountLabel: {
    color: "#9C98B2",
    fontSize: 11,
  },
  amount: {
    color: "#FFFFFF",
    fontSize: 23,
    fontWeight: "800",
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: "#3F3A5C",
    marginVertical: 15,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 9,
  },
  infoLabel: {
    color: "#9C98B2",
    fontSize: 11,
    flex: 1,
  },
  infoValue: {
    color: "#F5F3FF",
    fontSize: 11,
    fontWeight: "600",
    flex: 2,
    textAlign: "right",
  },

  payButton: {
    backgroundColor: "#7928CA",
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 15,
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  payButtonDisabled: {
    opacity: 0.65,
  },
  payButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  paidInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 12,
  },
  paidText: {
    color: "#35C98A",
    fontSize: 11,
    fontWeight: "600",
  },
  failedInfo: {
    color: "#FF9999",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 12,
  },

  stateCard: {
    backgroundColor: "#2F2C44",
    borderRadius: 18,
    padding: 28,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 190,
  },
  stateText: {
    color: "#9C98B2",
    fontSize: 12,
    marginTop: 10,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 6,
    textAlign: "center",
  },
  emptyText: {
    color: "#9C98B2",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 310,
  },
});