import { createHash } from "crypto";
import { Router } from "express";

import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase";
import { snap } from "../config/midtrans";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

// ======================================
// TAGIHAN UJI COBA PEMBAYARAN
// ======================================

router.post("/test", authMiddleware, async (req, res) => {
  try {
    // Hanya boleh digunakan saat mode pengujian diaktifkan.
    if (process.env.ENABLE_TEST_BILLING !== "true") {
      return res.status(403).json({
        success: false,
        message: "Fitur pembayaran uji coba tidak aktif.",
      });
    }

    const uid = res.locals.uid as string;

    const userSnap = await db.collection("users").doc(uid).get();

    if (!userSnap.exists || userSnap.data()?.role !== "praktikan") {
      return res.status(403).json({
        success: false,
        message: "Hanya praktikan yang dapat membuat tagihan uji coba.",
      });
    }

    // Buat ID tagihan baru.
    const tagihanRef = db.collection("tagihan").doc();

    await tagihanRef.set({
      uid,
      sesiId: "test_sesi",
      presensiId: "test_presensi",
      jenis: "keterlambatan",
      nominal: 5000,
      status: "pending",
      isTest: true,

      midtransOrderId: null,
      midtransTransactionId: null,
      paymentUrl: null,

      tanggalTagihan: FieldValue.serverTimestamp(),
      waktuPembayaran: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(201).json({
      success: true,
      message: "Tagihan uji coba berhasil dibuat.",
      data: {
        tagihanId: tagihanRef.id,
        nominal: 5000,
      },
    });
  } catch (error) {
    console.error("Gagal membuat tagihan uji coba:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal membuat tagihan uji coba.",
    });
  }
});

type SnapPaymentParams = {
  transaction_details: {
    order_id: string;
    gross_amount: number;
  };

  item_details?: {
    id: string;
    price: number;
    quantity: number;
    name: string;
  }[];

  customer_details?: {
    first_name?: string;
    email?: string;
  };
};

router.post("/:tagihanId/bayar", authMiddleware, async (req, res) => {
  try {
    const uid = res.locals.uid as string;
    const tagihanId = req.params.tagihanId;

    if (!tagihanId || typeof tagihanId !== "string") {
      return res.status(400).json({
        success: false,
        message: "ID tagihan tidak valid.",
      });
    }

    // 1. Ambil tagihan
    const tagihanRef = db.collection("tagihan").doc(tagihanId);
    const tagihanSnap = await tagihanRef.get();

    if (!tagihanSnap.exists) {
      return res.status(404).json({
        success: false,
        message: "Tagihan tidak ditemukan.",
      });
    }

    const tagihan = tagihanSnap.data()!;

    // 2. Pastikan tagihan milik pengguna yang login
    if (tagihan.uid !== uid) {
      return res.status(403).json({
        success: false,
        message: "Kamu tidak memiliki akses ke tagihan ini.",
      });
    }

    // 3. Pastikan tagihan belum dibayar
    if (tagihan.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Tagihan ini sudah tidak menunggu pembayaran.",
      });
    }

    const nominal = Number(tagihan.nominal);

    if (!Number.isSafeInteger(nominal) || nominal <= 0) {
      return res.status(400).json({
        success: false,
        message: "Nominal tagihan tidak valid.",
      });
    }

    // 4. Jika transaksi sudah dibuat, gunakan URL yang tersimpan
    if (tagihan.paymentUrl && tagihan.midtransOrderId) {
      return res.json({
        success: true,
        message: "Transaksi pembayaran sudah tersedia.",
        data: {
          tagihanId,
          paymentUrl: tagihan.paymentUrl,
          orderId: tagihan.midtransOrderId,
          nominal,
        },
      });
    }

    // 5. Ambil profil pengguna
    const userSnap = await db.collection("users").doc(uid).get();

    if (!userSnap.exists) {
      return res.status(404).json({
        success: false,
        message: "Profil pengguna tidak ditemukan.",
      });
    }

    const user = userSnap.data()!;

    // ID transaksi konsisten untuk satu tagihan
    const hash = createHash("sha256")
      .update(tagihanId)
      .digest("hex")
      .slice(0, 24);

    const orderId = `LT-${hash}`;

    // 6. Buat transaksi Midtrans
    const parameter: SnapPaymentParams = {
    transaction_details: {
        order_id: orderId,
        gross_amount: nominal,
    },

    item_details: [
        {
        id: tagihanId,
        price: nominal,
        quantity: 1,
        name: "Denda Keterlambatan LabTrack",
        },
    ],

    customer_details: {
        first_name: user.nama || "Praktikan LabTrack",
        ...(typeof user.email === "string" && user.email.trim()
          ? { email: user.email.trim() }
          : {}),
    },
    };

    const transaction = await snap.createTransaction(parameter);

    if (!transaction.redirect_url) {
      throw new Error("Midtrans tidak memberikan URL pembayaran.");
    }

    // 7. Simpan informasi transaksi ke Firestore
    await tagihanRef.update({
      midtransOrderId: orderId,
      paymentUrl: transaction.redirect_url,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // 8. Kirim URL pembayaran ke aplikasi
    return res.json({
      success: true,
      message: "Transaksi pembayaran berhasil dibuat.",
      data: {
        tagihanId,
        orderId,
        paymentUrl: transaction.redirect_url,
        nominal,
      },
    });
  } catch (error) {
    console.error("Gagal membuat pembayaran:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal membuat transaksi pembayaran.",
    });
  }
});

export default router;