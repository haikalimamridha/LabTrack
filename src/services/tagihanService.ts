import {
    collection,
    onSnapshot,
    query,
    where,
} from "@react-native-firebase/firestore";

import { API_BASE_URL } from "@/config/api";
import { auth, firestore } from "@/config/firebase";
import { getIdToken } from "@react-native-firebase/auth";

export type StatusTagihan = "pending" | "success" | "failed";

export type Tagihan = {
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
  tanggalTagihan?: {
    toDate?: () => Date;
  } | null;
  waktuPembayaran?: {
    toDate?: () => Date;
  } | null;
};

type HasilPembayaran = {
  success: boolean;
  message: string;
  data?: {
    tagihanId: string;
    orderId: string;
    paymentUrl: string;
    nominal: number;
  };
};

// Mendengarkan tagihan milik praktikan secara real-time
export function subscribeTagihanSaya(
  uid: string,
  onData: (data: Tagihan[]) => void,
  onError?: (error: Error) => void
) {
  const q = query(
    collection(firestore, "tagihan"),
    where("uid", "==", uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const data = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      })) as Tagihan[];

      data.sort((a, b) => {
        const waktuA = a.tanggalTagihan?.toDate?.()?.getTime() ?? 0;
        const waktuB = b.tanggalTagihan?.toDate?.()?.getTime() ?? 0;

        return waktuB - waktuA;
      });

      onData(data);
    },
    (error) => {
      onError?.(error);
    }
  );
}

// Meminta backend membuat atau mengambil transaksi Midtrans
export async function buatPembayaran(
  tagihanId: string
): Promise<HasilPembayaran> {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Kamu belum login.");
  }

  const token = await getIdToken(currentUser);

  const response = await fetch(
    `${API_BASE_URL}/api/tagihan/${encodeURIComponent(tagihanId)}/bayar`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const result = (await response.json()) as HasilPembayaran;

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Gagal membuat pembayaran.");
  }

  if (!result.data?.paymentUrl) {
    throw new Error("URL pembayaran tidak tersedia.");
  }

  return result;
}