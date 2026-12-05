
import { Router } from "express";
import {
    FieldValue,
} from "firebase-admin/firestore";

import { db } from "../config/firebase.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = Router();

const DENDA_KETERLAMBATAN = Number(
  process.env.DENDA_KETERLAMBATAN ?? 0,
);

// Zona waktu operasional LabTrack.
const OFFSET_JAKARTA = "+07:00";

// Endpoint: POST /api/presensi
router.post("/", authMiddleware, async (_req, res) => {
  try {
    const uid = res.locals.uid as string;
    const { sesiId } = _req.body;

    if (!sesiId || typeof sesiId !== "string") {
      res.status(400).json({
        success: false,
        message: "ID sesi wajib diisi.",
      });
      return;
    }


    // Waktu server, bukan waktu dari perangkat praktikan.
    const waktuHadir = new Date();

    const hasil = await db.runTransaction(async (transaction) => {
      // 1. Ambil profil pengguna.
      const userRef = db.collection("users").doc(uid);
      const userSnapshot = await transaction.get(userRef);

      if (!userSnapshot.exists) {
        return {
          code: "USER_NOT_FOUND",
        };
      }

      const user = userSnapshot.data()!;

      if (user.role !== "praktikan") {
        return {
          code: "NOT_PRAKTIKAN",
        };
      }

      // 2. Ambil data sesi.
      const sesiRef = db.collection("sessions").doc(sesiId);
      const sesiSnapshot = await transaction.get(sesiRef);

      if (!sesiSnapshot.exists) {
        return {
          code: "SESSION_NOT_FOUND",
        };
      }

      const sesi = sesiSnapshot.data()!;

      if (sesi.status !== "open") {
        return {
          code: "SESSION_CLOSED",
        };
      }

      // 3. Pastikan praktikan berasal dari kelas sesi.
      if (user.kelasId !== sesi.kelasId) {
        return {
          code: "CLASS_MISMATCH",
        };
      }

      // 4. Tentukan ID presensi.
      const presensiId = `${sesiId}_${uid}`;

      const presensiRef = db
        .collection("attendance")
        .doc(presensiId);

      const presensiSnapshot = await transaction.get(presensiRef);

      if (presensiSnapshot.exists) {
        return {
          code: "ALREADY_ATTENDED",
        };
      }

      // 5. Validasi tanggal dan waktu sesi.
      const tanggal = sesi.tanggal;
      const waktuMulai = sesi.waktuMulai;

      if (
        typeof tanggal !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(tanggal) ||
        typeof waktuMulai !== "string" ||
        !/^\d{2}:\d{2}$/.test(waktuMulai)
      ) {
        return {
          code: "INVALID_SESSION_TIME",
        };
      }

      // Waktu sesi menggunakan zona Asia/Jakarta (UTC+7).
      const waktuMulaiSesi = new Date(
        `${tanggal}T${waktuMulai}:00${OFFSET_JAKARTA}`,
      );

      if (Number.isNaN(waktuMulaiSesi.getTime())) {
        return {
          code: "INVALID_SESSION_TIME",
        };
      }

        // Ambil grace period dari konfigurasi sesi.
        // Jika sesi lama belum memiliki field, gunakan default 10 menit.
        const gracePeriodMinutes =
        Number.isInteger(sesi.gracePeriodMinutes) &&
        sesi.gracePeriodMinutes >= 0
            ? sesi.gracePeriodMinutes
            : 10;

        // Batas akhir toleransi.
        const batasTepatWaktu =
        waktuMulaiSesi.getTime() +
        gracePeriodMinutes * 60 * 1000;

        // Tepat di batas toleransi masih tepat waktu.
        const terlambat =
        waktuHadir.getTime() > batasTepatWaktu;

        
        if (
            terlambat &&
            (!Number.isSafeInteger(DENDA_KETERLAMBATAN) ||
                DENDA_KETERLAMBATAN <= 0)
            ) {
            return {
                code: "INVALID_FINE_CONFIG",
            };
        }
      // 6. Siapkan data presensi.
        transaction.create(presensiRef, {
        sessionId: sesiId,
        kelasId: sesi.kelasId,
        mataPraktikumId: sesi.mataPraktikumId,
        uid,
        nama: user.nama ?? "",
        nim: user.nim ?? "",
        status: terlambat ? "terlambat" : "hadir",
        terlambat,
        gracePeriodMinutes,
        createdAt: FieldValue.serverTimestamp(),
        });

      let tagihanId: string | null = null;

      // 7. Buat tagihan jika terlambat.
      if (terlambat) {
        tagihanId = `late_${presensiId}`;

        const tagihanRef = db
          .collection("tagihan")
          .doc(tagihanId);

        // Dokumen presensi dan tagihan dibuat dalam
        // satu transaksi Firestore.
        transaction.create(tagihanRef, {
          uid,
          sesiId,
          presensiId,
          jenis: "keterlambatan",
          nominal: DENDA_KETERLAMBATAN,
          status: "pending",
          midtransOrderId: null,
          midtransTransactionId: null,
          paymentUrl: null,
          tanggalTagihan: FieldValue.serverTimestamp(),
          waktuPembayaran: null,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      return {
        code: "SUCCESS",
        terlambat,
        nominalDenda: terlambat
          ? DENDA_KETERLAMBATAN
          : 0,
        tagihanId,
        waktuHadir: waktuHadir.toISOString(),
      };
    });

    // 8. Respons kepada aplikasi.
    switch (hasil.code) {
      case "USER_NOT_FOUND":
        res.status(404).json({
          success: false,
          message: "Profil pengguna tidak ditemukan.",
        });
        return;

      case "NOT_PRAKTIKAN":
        res.status(403).json({
          success: false,
          message: "Hanya praktikan yang dapat melakukan presensi.",
        });
        return;

      case "SESSION_NOT_FOUND":
        res.status(404).json({
          success: false,
          message: "Sesi tidak ditemukan.",
        });
        return;

      case "SESSION_CLOSED":
        res.status(400).json({
          success: false,
          message: "Presensi gagal: sesi tidak sedang dibuka.",
        });
        return;

      case "CLASS_MISMATCH":
        res.status(403).json({
          success: false,
          message: "Kamu tidak terdaftar di kelas sesi ini.",
        });
        return;

      case "ALREADY_ATTENDED":
        res.status(409).json({
          success: false,
          message: "Kamu sudah melakukan presensi di sesi ini.",
        });
        return;

      case "INVALID_SESSION_TIME":
        res.status(500).json({
          success: false,
          message: "Data tanggal atau waktu sesi tidak valid.",
        });
        return;

        case "INVALID_FINE_CONFIG":
            res.status(500).json({
                success: false,
                message: "Konfigurasi denda belum benar.",
            });
        return;

      case "SUCCESS":
        res.status(201).json({
          success: true,
          message: hasil.terlambat
            ? "Presensi berhasil. Kamu terlambat dan dikenakan denda."
            : "Presensi berhasil dicatat!",
          data: {
            terlambat: hasil.terlambat,
            nominalDenda: hasil.nominalDenda,
            tagihanId: hasil.tagihanId,
            waktuHadir: hasil.waktuHadir,
          },
        });
        return;
    }
  } catch (error) {
    console.error("Proses presensi gagal:", error);

    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat memproses presensi.",
    });
  }
});

export default router;
