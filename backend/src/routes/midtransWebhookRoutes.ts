
import { createHash, timingSafeEqual } from "crypto";
import { Router } from "express";
import { FieldValue } from "firebase-admin/firestore";

import { db } from "../config/firebase";

const router = Router();

type MidtransNotification = {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_id?: string;
  transaction_status?: string;
  fraud_status?: string;
};

router.post("/", async (req, res) => {
  try {
    const body = req.body as MidtransNotification;

    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_id,
      transaction_status,
      fraud_status,
    } = body;

    // 1. Validasi data wajib
    if (
      !order_id ||
      !status_code ||
      !gross_amount ||
      !signature_key ||
      !transaction_status
    ) {
      return res.status(400).json({
        success: false,
        message: "Data notifikasi tidak lengkap.",
      });
    }

    // 2. Verifikasi signature Midtrans
    const secretKey = process.env.MIDTRANS_SIGNATURE_SECRET_KEY;

    if (!secretKey) {
      console.error("MIDTRANS_SIGNATURE_SECRET_KEY belum diatur.");

      return res.status(500).json({
        success: false,
        message: "Konfigurasi webhook belum tersedia.",
      });
    }

    const signatureExpected = createHash("sha512")
      .update(order_id + status_code + gross_amount + secretKey)
      .digest("hex");

    const receivedBuffer = Buffer.from(signature_key, "hex");
    const expectedBuffer = Buffer.from(signatureExpected, "hex");

    const signatureValid =
      receivedBuffer.length === expectedBuffer.length &&
      timingSafeEqual(receivedBuffer, expectedBuffer);

    if (!signatureValid) {
      console.error("Signature webhook tidak valid:", order_id);

      return res.status(401).json({
        success: false,
        message: "Signature notifikasi tidak valid.",
      });
    }

    // 3. Cari tagihan berdasarkan order ID
    const tagihanQuery = await db
      .collection("tagihan")
      .where("midtransOrderId", "==", order_id)
      .limit(1)
      .get();

    // Test Notification atau transaksi yang tidak terkait LabTrack
    if (tagihanQuery.empty) {
      console.log(
        "Notifikasi valid, tetapi tidak ada tagihan LabTrack:",
        order_id
      );

      return res.status(200).json({
        success: true,
        message: "Notifikasi valid diterima. Tidak ada tagihan LabTrack terkait.",
      });
    }

    const tagihanRef = tagihanQuery.docs[0].ref;

    // 4. Tentukan status pembayaran
    let statusBaru: "pending" | "success" | "failed" | null = null;

    if (transaction_status === "settlement") {
      statusBaru = "success";
    } else if (
      transaction_status === "capture" &&
      fraud_status === "accept"
    ) {
      statusBaru = "success";
    } else if (transaction_status === "pending") {
      statusBaru = "pending";
    } else if (
      ["deny", "cancel", "expire"].includes(transaction_status)
    ) {
      statusBaru = "failed";
    }

    // Status lain tidak mengubah tagihan
    if (!statusBaru) {
      return res.status(200).json({
        success: true,
        message: "Notifikasi diterima tanpa perubahan status tagihan.",
      });
    }

    // 5. Update tagihan secara transaksional
    await db.runTransaction(async (transaction) => {
      const tagihanSnap = await transaction.get(tagihanRef);

      if (!tagihanSnap.exists) {
        throw new Error("TAGIHAN_NOT_FOUND");
      }

      const tagihan = tagihanSnap.data()!;

      // Pastikan nominal transaksi sesuai
      if (Number(gross_amount) !== Number(tagihan.nominal)) {
        throw new Error("NOMINAL_MISMATCH");
      }

      // Jangan menurunkan status pembayaran yang sudah sukses
      if (tagihan.status === "success") {
        return;
      }

      const updateData: Record<string, unknown> = {
        status: statusBaru,
        midtransTransactionId: transaction_id ?? null,
        updatedAt: FieldValue.serverTimestamp(),
      };

      if (statusBaru === "success") {
        updateData.waktuPembayaran = FieldValue.serverTimestamp();
      }

      transaction.update(tagihanRef, updateData);
    });

    return res.status(200).json({
      success: true,
      message: "Notifikasi pembayaran berhasil diproses.",
    });
  } catch (error) {
    console.error("Webhook Midtrans gagal:", error);

    if (error instanceof Error && error.message === "NOMINAL_MISMATCH") {
      return res.status(400).json({
        success: false,
        message: "Nominal transaksi tidak sesuai tagihan.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Gagal memproses notifikasi pembayaran.",
    });
  }
});

export default router;
