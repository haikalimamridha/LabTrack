
import * as Location from "expo-location";

export type ValidasiLokasi = {
  status: "valid" | "retry_accuracy" | "retry_borderline" | "outside";
  jarakMeter: number;
  accuracyMeter: number;
  pesan: string;
};

export type HasilCekLokasi = {
  berhasil: boolean;
  hasil?: ValidasiLokasi;
  error?: string;
};

export type TargetGeofence = {
  latitude: number;
  longitude: number;
  radiusMeter: number;
  namaLokasi?: string;
};

const ACCURACY_MAKSIMAL = 30;
const TOLERANSI_RADIUS = 5;

// Menghitung jarak antara dua titik koordinat menggunakan Haversine
export function hitungJarakMeter(
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number
): number {
  const R = 6371000;

  const toRad = (derajat: number) => (derajat * Math.PI) / 180;

  const dLat = toRad(latitude2 - latitude1);
  const dLon = toRad(longitude2 - longitude1);

  const lat1 = toRad(latitude1);
  const lat2 = toRad(latitude2);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

// Validasi posisi terhadap lokasi laboratorium
export function validasiLokasi(
  latitudePraktikan: number,
  longitudePraktikan: number,
  accuracyMeter: number,
  target: TargetGeofence
): ValidasiLokasi {
  const jarakMeter = hitungJarakMeter(
    latitudePraktikan,
    longitudePraktikan,
    target.latitude,
    target.longitude
  );

  const namaLokasi = target.namaLokasi ?? "laboratorium";

  if (accuracyMeter > ACCURACY_MAKSIMAL) {
    return {
      status: "retry_accuracy",
      jarakMeter,
      accuracyMeter,
      pesan: "Akurasi GPS kurang baik. Silakan coba mengambil lokasi kembali.",
    };
  }

  if (jarakMeter <= target.radiusMeter) {
    return {
      status: "valid",
      jarakMeter,
      accuracyMeter,
      pesan: `Lokasi Anda berada dalam area ${namaLokasi}.`,
    };
  }

  if (jarakMeter <= target.radiusMeter + TOLERANSI_RADIUS) {
    return {
      status: "retry_borderline",
      jarakMeter,
      accuracyMeter,
      pesan: `Anda berada dekat batas area ${namaLokasi}. Silakan coba mengambil lokasi kembali.`,
    };
  }

  return {
    status: "outside",
    jarakMeter,
    accuracyMeter,
    pesan: `Anda berada di luar area ${namaLokasi}.`,
  };
}

// Mengambil lokasi perangkat dan mengevaluasi geofence
export async function cekLokasi(
  target: TargetGeofence
): Promise<HasilCekLokasi> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();

    if (permission.status !== "granted") {
      return {
        berhasil: false,
        error: "Izin lokasi diperlukan untuk melakukan presensi.",
      };
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const { latitude, longitude, accuracy } = location.coords;

    if (accuracy === null) {
      return {
        berhasil: false,
        error: "Akurasi GPS tidak dapat diketahui. Silakan coba kembali.",
      };
    }

    const hasil = validasiLokasi(
      latitude,
      longitude,
      accuracy,
      target
    );

    return {
      berhasil: true,
      hasil,
    };
  } catch {
    return {
      berhasil: false,
      error: "Gagal mendapatkan lokasi. Pastikan GPS Anda aktif dan coba kembali.",
    };
  }
}

// Konfigurasi umum validasi GPS
export const konfigurasiGeofence = {
  accuracyMaksimal: ACCURACY_MAKSIMAL,
  toleransiMeter: TOLERANSI_RADIUS,
};
